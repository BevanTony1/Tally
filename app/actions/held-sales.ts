'use server'

import * as z from 'zod'
import { and, asc, eq, inArray, sql, type SQL } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { customerTable, heldSaleLineTable, heldSaleTable, itemTable } from '@/db/schema'
import { verifyPageAccess, type Transaction } from '@/app/lib/dal'
import { heldSaleGoneMessage, maxHoldNote, type HeldSaleResult, type HoldRequest } from '@/app/lib/held-sale-options'
import { unitNames } from '@/app/lib/item-options'
import { findLocation } from '@/app/lib/locations'
import { customerGoneMessage } from '@/app/lib/sale-options'
import { selectOpenShift } from '@/app/lib/shifts'
import { StockError } from '@/app/lib/stock'
import { quantitySchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const holdSchema = z.object({
    key: z.uuid(),
    locationId: idSchema,
    customerId: idSchema.nullable(),
    note: z.string().trim().max(maxHoldNote, 'Note is too long'),
    lines: z.array(z.object({ itemId: idSchema, unit: z.enum(unitNames), quantity: quantitySchema })).min(1, 'Add at least one item').max(500, 'Too many items for one sale')
        .refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length)
})

const closeSchema = z.object({ id: idSchema, key: z.uuid(), locationId: idSchema })

// Sets a cart aside. Nothing is sold and no stock is reserved, so this needs no open shift.
export async function holdSale(request: HoldRequest): Promise<HeldSaleResult> {
    const { userId, itemFilter } = await verifyPageAccess('/pos')

    const parsedData = holdSchema.safeParse(request)
    if(!parsedData.success){
        const [{ path, message }] = parsedData.error.issues
        // Only these can go wrong on the screen
        return { success: false, message: path[0] === 'note' || (path[0] === 'lines' && (path.length === 1 || path[2] === 'quantity')) ? message : 'Could not hold the sale' }
    }
    const { key, locationId, customerId, note, lines } = parsedData.data

    let problem: string | null
    try {
        problem = await db.transaction(async (tx) => {
            // The same one can arrive twice, when the answer to the first one got lost. The second one waits here for the first.
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`)
            const [earlier] = await tx.select({ createdById: heldSaleTable.createdById }).from(heldSaleTable).where(eq(heldSaleTable.holdKey, key)).limit(1)
            // Also when someone resumed it meanwhile. Holding it again would sell it twice.
            if(earlier) return earlier.createdById === userId ? null : 'Could not hold the sale'

            const location = await findLocation(tx, locationId)
            const shift = await selectOpenShift(tx, userId)
            if(shift && shift.locationId !== location.id) return `Shift #${shift.id} is at another location. Check where you are selling and try again.`
            if(customerId !== null){
                // Locked, so they can't be deleted until this is saved
                const [customer] = await tx.select({ id: customerTable.id }).from(customerTable).where(eq(customerTable.id, customerId)).for('key share')
                if(!customer) return customerGoneMessage
            }
            const items = await tx.select({ id: itemTable.id }).from(itemTable).where(and(inArray(itemTable.id, lines.map((line) => line.itemId)), itemFilter)).orderBy(asc(itemTable.id)).for('key share')
            if(items.length < lines.length) return 'An item in the cart no longer exists. Remove it and try again.'

            const [{ id }] = await tx.insert(heldSaleTable).values({ holdKey: key, locationId: location.id, customerId, note, createdById: userId }).returning({ id: heldSaleTable.id })
            await tx.insert(heldSaleLineTable).values(lines.map((line, position) => ({ ...line, heldSaleId: id, position })))
            return null
        })
    } catch (error) {
        // About the location
        if(!(error instanceof StockError)) throw error
        problem = error.message
    }

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if(problem) return { success: false, message: problem }
    await setToast('Sale on hold')
    return { success: true }
}

// Takes it off the list, for one person only. Returns why it can't.
async function closeHeldSale(tx: Transaction, { id, key, locationId }: z.infer<typeof closeSchema>, itemFilter: SQL | undefined){
    // Locked, so when two people do this at once, the second one finds it closed
    const [sale] = await tx.select({ closeKey: heldSaleTable.closeKey, closedAt: heldSaleTable.closedAt, locationId: heldSaleTable.locationId }).from(heldSaleTable).where(eq(heldSaleTable.id, id)).for('update')
    if(!sale) return heldSaleGoneMessage
    // The same request again, when the answer to the first one got lost
    if(sale.closedAt) return sale.closeKey === key ? null : heldSaleGoneMessage
    if(sale.locationId !== locationId) return 'This sale is on hold at another location.'
    if(itemFilter){
        const lines = await tx.select({ isVisible: sql<boolean>`(${itemFilter}) is true` }).from(heldSaleLineTable).innerJoin(itemTable, eq(heldSaleLineTable.itemId, itemTable.id)).where(eq(heldSaleLineTable.heldSaleId, id))
        // The list doesn't show these either
        if(lines.some((line) => !line.isVisible)) return heldSaleGoneMessage
    }
    await tx.delete(heldSaleLineTable).where(eq(heldSaleLineTable.heldSaleId, id))
    await tx.update(heldSaleTable).set({ closedAt: new Date(), closeKey: key, locationId: null, customerId: null }).where(eq(heldSaleTable.id, id))
    return null
}

// The POS has what is in it already, and puts that in the cart after this said yes
export async function resumeHeldSale(id: number, key: string, locationId: number): Promise<HeldSaleResult> {
    const { itemFilter } = await verifyPageAccess('/pos')

    const parsedData = closeSchema.safeParse({ id, key, locationId })
    if(!parsedData.success) return { success: false, message: 'Could not resume the sale' }
    const problem = await db.transaction((tx) => closeHeldSale(tx, parsedData.data, itemFilter))
    revalidatePath('/', 'layout')
    return problem ? { success: false, message: problem } : { success: true }
}

export async function deleteHeldSale(id: number, key: string, locationId: number): Promise<HeldSaleResult> {
    const { itemFilter } = await verifyPageAccess('/pos')

    const parsedData = closeSchema.safeParse({ id, key, locationId })
    if(!parsedData.success) return { success: false, message: 'Could not delete the sale' }
    const problem = await db.transaction((tx) => closeHeldSale(tx, parsedData.data, itemFilter))
    revalidatePath('/', 'layout')
    if(problem) return { success: false, message: problem }
    await setToast('Held sale deleted')
    return { success: true }
}
