'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { saleLineTable, salePaymentTable, saleTable } from '@/db/schema'
import { selectNeedsShift } from '@/app/lib/accounting'
import { formatCents, toCents, toThousandths } from '@/app/lib/amounts'
import { selectSalePayments, verifyPageAccess } from '@/app/lib/dal'
import { unitNames } from '@/app/lib/item-options'
import { findLocation } from '@/app/lib/locations'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { methodGoneMessage, paymentProblems, settlePayments } from '@/app/lib/payment-options'
import { customerGoneMessage, toCashPart, type Checkout, type CompletedSale } from '@/app/lib/sale-options'
import { insertSale, lockCustomer, prepareSale, SaleError, saleChangedMessage } from '@/app/lib/sales'
import { shiftChangedMessage } from '@/app/lib/shift-options'
import { selectOpenShift } from '@/app/lib/shifts'
import { StockError } from '@/app/lib/stock'
import { pastDateSchema, quantitySchema } from '@/app/lib/stock-schemas'

const amountSchema = z.string().regex(/^\d{1,27}(\.\d{1,2})?$/)

const checkoutSchema = z.object({
    key: z.uuid(),
    cashierId: z.int(),
    // These two aren't sent by a checkout that was kept in the browser from before there were locations and customers
    locationId: z.int().positive().max(2147483647).nullable().default(null),
    customerId: z.int().positive().max(2147483647).nullable().default(null),
    shiftId: z.int().nullable().optional(),
    date: pastDateSchema,
    lines: z.array(z.object({ itemId: z.int().positive().max(2147483647), unit: z.enum(unitNames).optional(), size: z.string().max(20).optional(), quantity: quantitySchema, price: amountSchema })).min(1, 'Add at least one item').max(500, 'Too many items for one sale')
        .refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length),
    total: amountSchema,
    taxAmount: amountSchema,
    payments: z.array(z.object({ method: z.string().min(1).max(50), amount: z.string().trim().max(20) })).min(1).max(100)
        .refine((payments) => new Set(payments.map((payment) => payment.method)).size === payments.length)
})

export type SaleResult = { success: true, sale: CompletedSale } | { success: false, message: string, isOtherCashier?: boolean, isCustomerGone?: boolean }

// For a checkout of someone else who used this browser before. It may be sold already, so this doesn't say.
const otherCashierResult: SaleResult = { success: false, message: 'This sale is from another cashier. Only they can finish it.', isOtherCashier: true }

class OtherCashierError extends Error {}

class CustomerGoneError extends Error {}

export async function completeSale(checkout: Checkout): Promise<SaleResult> {
    const { userId, itemFilter } = await verifyPageAccess('/pos')

    const parsedData = checkoutSchema.safeParse(checkout)
    if(!parsedData.success){
        const [{ path, message }] = parsedData.error.issues
        // Only these can go wrong on the screen
        return { success: false, message: path[0] === 'lines' && (path.length === 1 || path[2] === 'quantity') ? message : 'Could not complete the sale' }
    }
    const { key, cashierId, locationId, customerId, shiftId, date, lines, payments, ...shown } = parsedData.data
    if(cashierId !== userId) return otherCashierResult

    try {
        const sale = await db.transaction(async (tx): Promise<CompletedSale> => {
            // The same checkout can arrive twice, when the answer to the first one got lost. The second one waits here for the first.
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`)
            const [earlier] = await tx.select({ id: saleTable.id, total: saleTable.total, received: saleTable.received, customerId: saleTable.customerId, locationId: saleTable.locationId, createdById: saleTable.createdById })
                .from(saleTable).where(eq(saleTable.checkoutKey, key)).limit(1)
            if(earlier){
                if(earlier.createdById !== userId) throw new OtherCashierError()
                const { id, total, received } = earlier
                const earlierPayments = await selectSalePayments(tx, id)
                const sent = settlePayments(toCents(total)!, payments)
                const isSamePaid = sent.problem === null && sent.received === toCents(received) && sent.parts.length === earlierPayments.length
                    && sent.parts.every((part) => earlierPayments.some(({ method, amount }) => method === part.method && toCents(amount) === part.cents))
                // After changing the cart it is another sale, so don't pretend that one went through
                const earlierLines = await tx.select({ itemId: saleLineTable.itemId, unit: saleLineTable.unit, quantity: saleLineTable.quantity }).from(saleLineTable).where(eq(saleLineTable.saleId, id))
                const isSame = (locationId === null || earlier.locationId === locationId) && earlier.customerId === customerId && isSamePaid && earlierLines.length === lines.length
                    && lines.every((line) => earlierLines.some(({ itemId, unit, quantity }) => itemId === line.itemId && (line.unit === undefined || unit === line.unit) && toThousandths(quantity) === toThousandths(line.quantity)))
                if(!isSame) throw new SaleError(`Sale #${id} already went through before you changed this. Press Clear, and only sell what is not in it yet.`)
                return { id, total, payments: earlierPayments, cash: toCashPart(earlier, earlierPayments), isEarlier: true }
            }

            // Locked, so it can't be closed until this is saved
            const shift = await selectOpenShift(tx, userId, true)
            if(shiftId !== undefined && shiftId !== (shift?.id ?? null)) throw new SaleError(shiftChangedMessage)
            if(!shift && await selectNeedsShift(tx)) throw new SaleError('Open a shift before you sell.')

            const location = await findLocation(tx, locationId)
            // The money goes in the drawer of the shift
            if(shift && shift.locationId !== location.id) throw new SaleError(`Shift #${shift.id} is at another location. Close it before you sell here.`)
            if(customerId !== null && !await lockCustomer(tx, customerId)) throw new CustomerGoneError()

            const prepared = await prepareSale(tx, { lines, itemFilter, canSetPrice: false })
            const { total, taxAmount } = prepared
            // The customer never pays something else than the screen said
            if(total !== toCents(shown.total) || taxAmount !== toCents(shown.taxAmount)) throw new SaleError(saleChangedMessage)

            const settled = settlePayments(total, payments)
            if(settled.problem !== null) throw new SaleError(paymentProblems[settled.problem])
            const methods = await lockPaymentMethods(tx, 'forSales', payments.map((payment) => payment.method))
            if(!methods) throw new SaleError(methodGoneMessage)
            const paid = settled.parts.map(({ method, cents }) => ({ method, name: methods.find(({ key }) => key === method)!.name, amount: formatCents(cents) }))
            const amounts = { total: formatCents(total), received: formatCents(settled.received) }

            const id = await insertSale(tx, prepared, { checkoutKey: key, locationId: location.id, customerId, date, received: amounts.received, shiftId: shift?.id, createdById: userId })
            await tx.insert(salePaymentTable).values(paid.map(({ method, amount }, position) => ({ saleId: id, method, amount, position })))
            return { id, total: amounts.total, payments: paid, cash: toCashPart(amounts, paid), isEarlier: false }
        })
        // No toast and no redirect: the POS shows the change, and stays open for the next customer
        revalidatePath('/', 'layout')
        return { success: true, sale }
    } catch (error) {
        if(error instanceof OtherCashierError) return otherCashierResult
        if(error instanceof CustomerGoneError) return { success: false, message: customerGoneMessage, isCustomerGone: true }
        if(error instanceof SaleError || error instanceof StockError) return { success: false, message: error.message }
        throw error
    }
}
