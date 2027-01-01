'use server'

import * as z from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, count, eq, ne } from 'drizzle-orm'
import { db } from '@/db/index'
import { itemTable, itemUnitTable, stockBatchTable, stockEntryTable } from '@/db/schema'
import { visibleItem, verifyPageAccess } from '@/app/lib/dal'
import { toCents } from '@/app/lib/amounts'
import { setItemCost } from '@/app/lib/costs'
import { isForeignKeyViolation, isUniqueViolation } from '@/app/lib/db-errors'
import { defaultUnit, unitNames, units as unitOptions, type ItemUnitValues, type ItemValues, type Unit } from '@/app/lib/item-options'
import { costSchema, itemSchema, itemUnitsSchema } from '@/app/lib/item-schema'
import { findLocation } from '@/app/lib/locations'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { getServerToday, isPositive, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

export type ItemFormState = {
    message?: string
    errors?: { [Key in keyof ItemValues]?: string[] }
    inputs: ItemValues
} | null

// What the form sent, before checking what is in it
const unitInputsSchema = z.array(z.object({ unit: z.enum(unitNames), size: z.string().max(50), price: z.string().max(50) })).max(50)

// Null when it isn't from the form
function parseUnitInputs(text: FormDataEntryValue | null): ItemUnitValues[] | null {
    // A form from before there were other units
    if(text === null) return []
    try {
        return unitInputsSchema.safeParse(JSON.parse(String(text))).data ?? null
    } catch {
        return null
    }
}

function checkUnits(inputs: ItemUnitValues[], ownUnit: Unit){
    const parsedUnits = itemUnitsSchema.safeParse(inputs)
    if(!parsedUnits.success){
        const [{ path: [index], message }] = parsedUnits.error.issues
        return { error: typeof index === 'number' ? `Line ${index + 1}: ${message}` : message }
    }
    const names = parsedUnits.data.map(({ unit }) => unit)
    if(names.includes(ownUnit)) return { error: `${unitOptions[ownUnit].label} is the unit of the item already` }
    const double = names.find((name, index) => names.indexOf(name) !== index)
    return double ? { error: `${unitOptions[double].label} is in here twice` } : { units: parsedUnits.data }
}

// Creates an item when itemId is null
export async function saveItem(itemId: number | null, prevState: ItemFormState, formData: FormData): Promise<ItemFormState> {
    const { userId, access, canSeeCosts } = await verifyPageAccess('/item', itemId === null ? 'canCreate' : 'canEdit')

    const unitInputs = parseUnitInputs(formData.get('units'))
    const inputs = {
        name: String(formData.get('name') ?? ''),
        sku: String(formData.get('sku') ?? ''),
        unit: unitNames.find((name) => name === formData.get('unit')) ?? defaultUnit,
        units: unitInputs ?? [],
        category: String(formData.get('category') ?? ''),
        price: String(formData.get('price') ?? ''),
        cost: canSeeCosts ? String(formData.get('cost') ?? '') : '',
        shownCost: canSeeCosts ? String(formData.get('shownCost') ?? '') : '',
        hasStock: formData.get('hasStock') === 'on',
        minimumStock: String(formData.get('minimumStock') ?? ''),
        openingStock: String(formData.get('openingStock') ?? ''),
        locationId: String(formData.get('locationId') ?? ''),
        // Forms send line breaks as \r\n
        description: String(formData.get('description') ?? '').replaceAll('\r\n', '\n')
    }
    const parsedId = idSchema.nullable().safeParse(itemId)
    if(!parsedId.success || !unitInputs){
        return { message: 'Could not save', inputs }
    }
    const parsedData = itemSchema.safeParse({ ...inputs, unit: formData.get('unit') ?? undefined, hasStock: formData.get('hasStock') ?? undefined })
    const { units, error: unitsError } = checkUnits(unitInputs, inputs.unit)
    if(!parsedData.success || !units){
        return { errors: { ...(parsedData.success ? {} : z.flattenError(parsedData.error).fieldErrors), ...(unitsError && { units: [unitsError] }) }, inputs }
    }

    const { openingStock, locationId, cost, ...data } = parsedData.data
    const values = { ...data, minimumStock: data.hasStock ? data.minimumStock : null }
    // A delivery can have changed the cost meanwhile, so it is only saved when it was changed here
    const isCostChanged = canSeeCosts && formData.has('cost') && toCents(cost ?? '') !== toCents(inputs.shownCost)
    // The browser knows which day it is for the user
    const openingDate = pastDateSchema.catch(getServerToday).parse(String(formData.get('today') ?? ''))
    try {
        if(parsedId.data === null){
            await db.transaction(async (tx) => {
                const [item] = await tx.insert(itemTable).values({ ...values, cost, createdById: userId }).returning({ id: itemTable.id })
                if(units.length > 0) await tx.insert(itemUnitTable).values(units.map((unit) => ({ ...unit, itemId: item.id })))
                if(values.hasStock && isPositive(openingStock)){
                    const location = await findLocation(tx, locationId)
                    await addStockEntries(tx, [{ itemId: item.id, locationId: location.id, type: 'opening', quantity: openingStock, date: openingDate, reason: 'Opening stock', createdById: userId }])
                }
            })
        } else {
            const savedId = parsedId.data
            const problem = await db.transaction(async (tx) => {
                // Locked, so no stock is added while this looks for it
                const [item] = await tx.select({ id: itemTable.id, unit: itemTable.unit }).from(itemTable).where(visibleItem(savedId, userId, access)).for('update')
                if(!item) return { message: 'This item no longer exists' }
                // Their sizes are in the unit of the item, so a box of 12 pieces would become a box of 12 kilograms
                if(units.length > 0 && values.unit !== item.unit){
                    const [earlier] = await tx.select({ id: itemUnitTable.id }).from(itemUnitTable).where(eq(itemUnitTable.itemId, savedId)).limit(1)
                    if(earlier) return { errors: { unit: ['Remove the other units before you change this'] } }
                }
                if(!values.hasStock){
                    const [{ entries }] = await tx.select({ entries: count() }).from(stockEntryTable).where(eq(stockEntryTable.itemId, savedId))
                    if(entries > 0) return { errors: { hasStock: ['This item has stock entries, so it has to keep its stock'] } }
                }
                await tx.update(itemTable).set(values).where(eq(itemTable.id, savedId))
                // Nothing refers to these, because orders and sales have the size they were made with
                await tx.delete(itemUnitTable).where(eq(itemUnitTable.itemId, savedId))
                if(units.length > 0) await tx.insert(itemUnitTable).values(units.map((unit) => ({ ...unit, itemId: savedId })))
                if(isCostChanged) await setItemCost(tx, savedId, cost)
            })
            if(problem) return { ...problem, inputs }
        }
    } catch (error) {
        // The SKU is the only value that has to be unique
        if(isUniqueViolation(error)) return { errors: { sku: ['Another item already has this SKU'] }, inputs }
        if(error instanceof StockError){
            // The locations on the screen can be out of date
            revalidatePath('/', 'layout')
            return { errors: { locationId: [error.message] }, inputs }
        }
        throw error
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Item created' : 'Item saved')
    redirect('/item')
}

// Corrects what a batch cost, and with that also the profit of what was sold from it. Returns what is wrong, or nothing.
export async function correctBatchCost(batchId: number, cost: string): Promise<string | undefined> {
    const { userId, access, canSeeCosts } = await verifyPageAccess('/item', 'canEdit')
    const parsedId = idSchema.safeParse(batchId)
    if(!canSeeCosts || !parsedId.success) return 'Could not save'
    const parsedCost = costSchema.safeParse(cost)
    if(!parsedCost.success) return parsedCost.error.issues[0].message
    if(parsedCost.data === null) return 'Fill in what one unit cost, or 0 when it was free'

    const problem = await db.transaction(async (tx) => {
        const [batch] = await tx.select({ itemId: stockBatchTable.itemId, type: stockEntryTable.type }).from(stockBatchTable).innerJoin(stockEntryTable, eq(stockBatchTable.entryId, stockEntryTable.id)).where(eq(stockBatchTable.entryId, parsedId.data)).limit(1)
        // Locked, so it doesn't change while something is saved that uses it
        const [item] = batch ? await tx.select({ id: itemTable.id }).from(itemTable).where(visibleItem(batch.itemId, userId, access)).for('update') : []
        if(!item) return 'This item no longer exists'
        if(batch.type === 'receipt') return 'This is the cost of the purchase order, so it can\'t be changed'
        await tx.update(stockBatchTable).set({ cost: parsedCost.data }).where(eq(stockBatchTable.entryId, parsedId.data))
    })
    revalidatePath('/', 'layout')
    return problem
}

export async function deleteItem(itemId: number): Promise<void> {
    const { userId, access } = await verifyPageAccess('/item', 'canDelete')

    const id = idSchema.parse(itemId)
    try {
        const isDeleted = await db.transaction(async (tx) => {
            const [item] = await tx.select({ id: itemTable.id }).from(itemTable).where(visibleItem(id, userId, access)).for('update')
            if(!item) return false
            // An item without entries besides its opening stock has no history worth keeping. Any other entry stops the delete.
            const [{ others }] = await tx.select({ others: count() }).from(stockEntryTable).where(and(eq(stockEntryTable.itemId, id), ne(stockEntryTable.type, 'opening')))
            if(others === 0) await tx.delete(stockEntryTable).where(eq(stockEntryTable.itemId, id))
            await tx.delete(itemTable).where(eq(itemTable.id, id))
            return true
        })
        if(isDeleted) await setToast('Item deleted')
    } catch (error) {
        if(!isForeignKeyViolation(error)) throw error
        // Stays on the item
        revalidatePath('/', 'layout')
        await setToast('This item is in use, so it can\'t be deleted')
        return
    }
    revalidatePath('/', 'layout')
    redirect('/item')
}
