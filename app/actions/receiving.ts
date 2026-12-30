'use server'

import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { purchaseOrderTable, receiptLineTable, receiptTable } from '@/db/schema'
import { selectOrderLines, verifyPageAccess } from '@/app/lib/dal'
import { toThousandths } from '@/app/lib/amounts'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { openOrderStatuses, quantityPrefix } from '@/app/lib/purchase-options'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { isPositive, optionalQuantitySchema, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

// What the form sent, by the id of the order line
const quantityInputsSchema = z.record(z.string().regex(/^[1-9]\d{0,8}$/), z.string().max(50)).refine((quantities) => Object.keys(quantities).length <= 500)

const receiptSchema = z.object({
    orderId: z.string().regex(/^[1-9]\d{0,8}$/, 'Choose a purchase order').transform(Number),
    locationId: locationIdSchema,
    date: pastDateSchema,
    note: z.string().trim().max(255, 'Delivery note is too long'),
    quantities: z.record(z.string(), optionalQuantitySchema).refine((quantities) => Object.values(quantities).some(isPositive), 'Fill in what arrived')
})

export type ReceiptValues = { orderId: string, locationId: string, date: string, note: string, quantities: Record<string, string> }

export type ReceiptFormState = {
    message?: string
    errors?: { [Key in keyof ReceiptValues]?: string }
    inputs: ReceiptValues
} | null

// Each input sends its own value, so what is on the screen is what gets saved, also when the scripts aren't loaded yet
function parseQuantities(formData: FormData){
    const inputs = [...formData].filter(([name]) => name.startsWith(quantityPrefix)).map(([name, value]) => [name.slice(quantityPrefix.length), value])
    return quantityInputsSchema.safeParse(Object.fromEntries(inputs)).data
}

export async function createReceipt(prevState: ReceiptFormState, formData: FormData): Promise<ReceiptFormState> {
    const { userId } = await verifyPageAccess('/receiving', 'canCreate')

    const quantityInputs = parseQuantities(formData)
    const inputs = {
        orderId: String(formData.get('orderId') ?? ''),
        locationId: String(formData.get('locationId') ?? ''),
        date: String(formData.get('date') ?? ''),
        note: String(formData.get('note') ?? ''),
        quantities: quantityInputs ?? {}
    }
    if(!quantityInputs){
        return { message: 'Could not save', inputs }
    }
    const parsedData = receiptSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors: { [Key in keyof ReceiptValues]?: string } = {}
        for(const { path: [field], message } of parsedData.error.issues) errors[field as keyof ReceiptValues] ??= message
        return { errors, inputs }
    }

    const { orderId, locationId, date, note, quantities } = parsedData.data
    let problem: string | undefined
    try {
        problem = await db.transaction(async (tx) => {
            // Locked, so two people can't receive the same things
            const [order] = await tx.select({ status: purchaseOrderTable.status }).from(purchaseOrderTable).where(eq(purchaseOrderTable.id, orderId)).for('update')
            if(!order || !openOrderStatuses.includes(order.status)) return 'Nothing can be received from this order anymore'

            const lines = await selectOrderLines(tx, [orderId])
            const received = Object.entries(quantities).filter(([, quantity]) => isPositive(quantity)).map(([lineId, quantity]) => ({ line: lines.find((line) => line.id === Number(lineId)), quantity }))
            const checked = received.flatMap(({ line, quantity }) => line ? [{ line, quantity }] : [])
            if(checked.length < received.length) return 'This order was changed meanwhile, open it again'

            const isTooMuch = ({ line, quantity }: typeof checked[number]) => toThousandths(quantity)! > toThousandths(line.remaining)!
            const tooMuch = checked.find(isTooMuch)
            if(tooMuch) return `Only ${tooMuch.line.remaining} of ${tooMuch.line.item} is still open on this order`

            const location = await findLocation(tx, locationId)
            const [receipt] = await tx.insert(receiptTable).values({ orderId, locationId: location.id, date, note, createdById: userId }).returning({ id: receiptTable.id })
            await tx.insert(receiptLineTable).values(checked.map(({ line, quantity }) => ({ receiptId: receipt.id, orderLineId: line.id, quantity })))
            // Services can be ordered too, but have no stock
            await addStockEntries(tx, checked.filter(({ line }) => line.hasStock).map(({ line, quantity }) => ({
                itemId: line.itemId, locationId: location.id, type: 'receipt' as const, quantity, date, reason: `Purchase order #${orderId}`, receiptId: receipt.id, createdById: userId
            })))

            const isComplete = (await selectOrderLines(tx, [orderId])).every((line) => !isPositive(line.remaining))
            await tx.update(purchaseOrderTable).set({ status: isComplete ? 'received' : 'partial' }).where(eq(purchaseOrderTable.id, orderId))
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        problem = error.message
    }
    if(problem){
        // What is on the screen can be out of date, like the locations
        revalidatePath('/', 'layout')
        return { message: problem, inputs }
    }

    revalidatePath('/', 'layout')
    await setToast('Received, and added to the stock')
    redirect('/receiving')
}
