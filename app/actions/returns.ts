'use server'

import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { paymentMethodTable, returnLineTable, returnTable, saleTable } from '@/db/schema'
import { formatAmount, toCents, toThousandths } from '@/app/lib/amounts'
import { getCompany } from '@/app/lib/company'
import { selectSaleLines, selectSalePayments, verifyPageAccess } from '@/app/lib/dal'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { cashKey, methodGoneMessage, type PaymentOption } from '@/app/lib/payment-options'
import { calculateRefund, refundWords, restockPrefix, returnRoute } from '@/app/lib/return-options'
import { shiftChangedMessage } from '@/app/lib/shift-options'
import { selectOpenShift } from '@/app/lib/shifts'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { isPositive, parseQuantityInputs, pastDateSchema, someQuantitySchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'
import { toOwnQuantity } from '@/app/lib/unit-options'

const returnSchema = z.object({
    returnKey: z.uuid(),
    saleId: z.string().regex(/^[1-9]\d{0,8}$/).transform(Number),
    locationId: locationIdSchema,
    date: pastDateSchema,
    refundMethod: z.string().min(1, 'Choose how the money is paid back').max(50, 'Choose how the money is paid back'),
    note: z.string().trim().max(255, 'Note is too long'),
    quantities: someQuantitySchema('Fill in what came back')
})

export type ReturnValues = {
    returnKey: string, saleId: string, locationId: string, date: string, refundMethod: string, note: string
    // By the id of the line of the sale
    quantities: Record<string, string>
    restock: Record<string, boolean>
}

export type ReturnFormState = {
    message?: string
    errors?: { [Key in keyof ReturnValues]?: string }
    inputs: ReturnValues
} | null

export async function createReturn(prevState: ReturnFormState, formData: FormData): Promise<ReturnFormState> {
    const { userId } = await verifyPageAccess(returnRoute, 'canCreate')

    const getText = (name: string) => String(formData.get(name) ?? '')
    const quantityInputs = parseQuantityInputs(formData)
    const inputs: ReturnValues = {
        returnKey: getText('returnKey'),
        saleId: getText('saleId'),
        locationId: getText('locationId'),
        date: getText('date'),
        refundMethod: getText('refundMethod'),
        note: getText('note'),
        quantities: quantityInputs ?? {},
        restock: Object.fromEntries(Object.keys(quantityInputs ?? {}).map((lineId) => [lineId, formData.get(`${restockPrefix}${lineId}`) === 'on']))
    }
    const parsedData = returnSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors: { [Key in keyof ReturnValues]?: string } = {}
        for(const { path: [field], message } of parsedData.error.issues) errors[field as keyof ReturnValues] ??= message
        // These two aren't fields that someone can correct
        return { message: !quantityInputs || errors.returnKey || errors.saleId ? 'Could not save' : undefined, errors, inputs }
    }

    const { returnKey, saleId, locationId, refundMethod, note, quantities } = parsedData.data
    const { currency } = await getCompany()
    let result: { id: number, total: string, method: PaymentOption } | { problem: string }
    try {
        result = await db.transaction(async (tx): Promise<typeof result> => {
            // Locked, so two people can't return the same things
            const [sale] = await tx.select({ date: saleTable.date, taxMode: saleTable.taxMode, taxRate: saleTable.taxRate }).from(saleTable).where(eq(saleTable.id, saleId)).for('update')
            if(!sale) return { problem: 'This sale no longer exists' }

            // The same form can arrive twice, when the answer to the first one got lost
            const [earlier] = await tx.select({ id: returnTable.id, total: returnTable.total, method: { key: paymentMethodTable.key, name: paymentMethodTable.name }, saleId: returnTable.saleId, createdById: returnTable.createdById }).from(returnTable)
                .innerJoin(paymentMethodTable, eq(returnTable.refundMethod, paymentMethodTable.key)).where(eq(returnTable.returnKey, returnKey)).limit(1)
            if(earlier) return earlier.saleId === saleId && earlier.createdById === userId ? earlier : { problem: 'Could not save. Open the sale again.' }

            // Without a date it is today, which can still be yesterday on the server
            const date = inputs.date === '' && parsedData.data.date < sale.date ? sale.date : parsedData.data.date
            if(date < sale.date) return { problem: `The date can't be before the sale, which was on ${sale.date}` }

            const lines = await selectSaleLines(tx, saleId)
            const filled = Object.entries(quantities).filter(([, quantity]) => isPositive(quantity)).map(([lineId, quantity]) => ({ line: lines.find((line) => line.id === Number(lineId)), quantity }))
            const checked = filled.flatMap(({ line, quantity }) => line ? [{ line, quantity, isRestocked: line.canRestock && inputs.restock[line.id] }] : [])
            if(checked.length < filled.length) return { problem: 'Could not save. Open the sale again.' }
            const tooMuch = checked.find(({ line, quantity }) => toThousandths(quantity)! > toThousandths(line.remaining)!)
            if(tooMuch) return { problem: `Only ${tooMuch.line.remaining} of ${tooMuch.line.name} can still come back` }
            // The stock is kept in the unit of the item
            const inexact = checked.find(({ line, quantity }) => toOwnQuantity(quantity, line.unitSize) === null)
            if(inexact) return { problem: `${inexact.quantity} of ${inexact.line.name} can't be counted exactly in the stock` }

            const { total, taxAmount, lineAmounts } = calculateRefund({ mode: sale.taxMode, rate: sale.taxRate }, lines, quantities)
            // Nobody gives back something else than the screen said. Without JavaScript it couldn't say so before.
            if(toCents(getText('total')) !== toCents(total)) return { problem: `The refund is ${formatAmount(total, currency)}. Check it, and press Submit again.` }

            // What the sale was paid with can always be used to pay it back
            const methods = await lockPaymentMethods(tx, 'forSales', [refundMethod], (await selectSalePayments(tx, saleId)).map(({ method }) => method))
            if(!methods) return { problem: methodGoneMessage }

            // Locked, so it can't be closed until this is saved
            const shift = await selectOpenShift(tx, userId, true)
            // The form said whether the cash counts for a drawer. One from before there were shifts didn't.
            if(refundMethod === cashKey && formData.has('shiftId') && getText('shiftId') !== String(shift?.id ?? '')) return { problem: shiftChangedMessage }

            const location = await findLocation(tx, locationId)
            const [{ id }] = await tx.insert(returnTable).values({ returnKey, saleId, locationId: location.id, date, refundMethod, total, taxAmount, note, shiftId: shift?.locationId === location.id ? shift.id : null, createdById: userId }).returning({ id: returnTable.id })
            await tx.insert(returnLineTable).values(checked.map(({ line, quantity, isRestocked }) => ({ returnId: id, saleLineId: line.id, quantity, amount: lineAmounts[line.id], isRestocked })))
            await addStockEntries(tx, checked.filter(({ isRestocked }) => isRestocked).map(({ line, quantity }) => ({
                itemId: line.itemId, locationId: location.id, type: 'return' as const, quantity: toOwnQuantity(quantity, line.unitSize)!, date, reason: `Return #${id} of sale #${saleId}`, returnId: id, createdById: userId
            })))
            return { id, total, method: methods[0] }
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        result = { problem: error.message }
    }

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if('problem' in result) return { message: result.problem, inputs }
    // What was saved, which isn't what was sent now when the form arrived twice
    await setToast(`Give back ${formatAmount(result.total, currency)} ${refundWords(result.method)}`)
    redirect(`${returnRoute}/${result.id}`)
}
