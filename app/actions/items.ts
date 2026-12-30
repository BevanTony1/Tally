'use server'

import * as z from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, count, eq, ne } from 'drizzle-orm'
import { db } from '@/db/index'
import { itemTable, stockEntryTable } from '@/db/schema'
import { visibleItem, verifyPageAccess } from '@/app/lib/dal'
import { isForeignKeyViolation, isUniqueViolation } from '@/app/lib/db-errors'
import { defaultUnit, unitNames, type ItemValues } from '@/app/lib/item-options'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { StockError } from '@/app/lib/stock'
import { getServerToday, isPositive, optionalQuantitySchema, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const itemSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    // In capitals, so the same code typed differently is still the same
    sku: z.string().trim().toUpperCase().min(1, 'SKU is required').max(64, 'SKU is too long'),
    unit: z.enum(unitNames, 'Choose a unit'),
    category: z.string().trim().max(255, 'Category is too long'),
    price: z.string().trim().regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Price must be a number like 12.50').transform((price) => price || null),
    // A checkbox is only sent when it is checked
    hasStock: z.literal('on').optional().transform((hasStock) => hasStock === 'on'),
    // Nothing is less than 0, so that is the same as none
    minimumStock: optionalQuantitySchema.transform((quantity) => isPositive(quantity) ? quantity : null),
    openingStock: optionalQuantitySchema,
    locationId: locationIdSchema,
    description: z.string().trim().max(5000, 'Description is too long')
})

export type ItemFormState = {
    message?: string
    errors?: { [Key in keyof ItemValues]?: string[] }
    inputs: ItemValues
} | null

// Creates an item when itemId is null
export async function saveItem(itemId: number | null, prevState: ItemFormState, formData: FormData): Promise<ItemFormState> {
    const { userId, access } = await verifyPageAccess('/item', itemId === null ? 'canCreate' : 'canEdit')

    const inputs = {
        name: String(formData.get('name') ?? ''),
        sku: String(formData.get('sku') ?? ''),
        unit: unitNames.find((name) => name === formData.get('unit')) ?? defaultUnit,
        category: String(formData.get('category') ?? ''),
        price: String(formData.get('price') ?? ''),
        hasStock: formData.get('hasStock') === 'on',
        minimumStock: String(formData.get('minimumStock') ?? ''),
        openingStock: String(formData.get('openingStock') ?? ''),
        locationId: String(formData.get('locationId') ?? ''),
        // Forms send line breaks as \r\n
        description: String(formData.get('description') ?? '').replaceAll('\r\n', '\n')
    }
    const parsedId = idSchema.nullable().safeParse(itemId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = itemSchema.safeParse({ ...inputs, unit: formData.get('unit') ?? undefined, hasStock: formData.get('hasStock') ?? undefined })
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { openingStock, locationId, ...data } = parsedData.data
    const values = { ...data, minimumStock: data.hasStock ? data.minimumStock : null }
    // The browser knows which day it is for the user
    const openingDate = pastDateSchema.catch(getServerToday).parse(String(formData.get('today') ?? ''))
    try {
        if(parsedId.data === null){
            await db.transaction(async (tx) => {
                const [item] = await tx.insert(itemTable).values({ ...values, createdById: userId }).returning({ id: itemTable.id })
                if(values.hasStock && isPositive(openingStock)){
                    const location = await findLocation(tx, locationId)
                    await tx.insert(stockEntryTable).values({ itemId: item.id, locationId: location.id, type: 'opening', quantity: openingStock, date: openingDate, reason: 'Opening stock', createdById: userId })
                }
            })
        } else {
            const savedId = parsedId.data
            const problem = await db.transaction(async (tx) => {
                // Locked, so no stock is added while this looks for it
                const [item] = await tx.select({ id: itemTable.id }).from(itemTable).where(visibleItem(savedId, userId, access)).for('update')
                if(!item) return { message: 'This item no longer exists' }
                if(!values.hasStock){
                    const [{ entries }] = await tx.select({ entries: count() }).from(stockEntryTable).where(eq(stockEntryTable.itemId, savedId))
                    if(entries > 0) return { errors: { hasStock: ['This item has stock entries, so it has to keep its stock'] } }
                }
                await tx.update(itemTable).set(values).where(eq(itemTable.id, savedId))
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
