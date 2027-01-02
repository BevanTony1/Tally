'use server'

import * as z from 'zod'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { customerTable, itemTable, itemUnitTable, saleLineTable, salePaymentTable, saleTable } from '@/db/schema'
import { selectNeedsShift, selectTax } from '@/app/lib/accounting'
import { formatCents, lineCents, toCents, toThousandths } from '@/app/lib/amounts'
import { selectSalePayments, verifyPageAccess } from '@/app/lib/dal'
import { unitNames } from '@/app/lib/item-options'
import { findLocation } from '@/app/lib/locations'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { methodGoneMessage, paymentProblems, settlePayments } from '@/app/lib/payment-options'
import { customerGoneMessage, toCashPart, type Checkout, type CompletedSale } from '@/app/lib/sale-options'
import { shiftChangedMessage } from '@/app/lib/shift-options'
import { selectOpenShift } from '@/app/lib/shifts'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { pastDateSchema, quantitySchema } from '@/app/lib/stock-schemas'
import { addTax } from '@/app/lib/tax-options'
import { inexactMessage, ownSize, toOwnQuantity } from '@/app/lib/unit-options'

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

// Thrown to undo everything, with words for the cashier
class SaleError extends Error {}

// For a checkout of someone else who used this browser before. It may be sold already, so this doesn't say.
const otherCashierResult: SaleResult = { success: false, message: 'This sale is from another cashier. Only they can finish it.', isOtherCashier: true }

class OtherCashierError extends Error {}

class CustomerGoneError extends Error {}

const changedMessage = 'A price, the tax or an item was changed meanwhile. Check the new total and try again.'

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
            if(customerId !== null){
                // Locked, so they can't be deleted until this is saved
                const [customer] = await tx.select({ id: customerTable.id }).from(customerTable).where(eq(customerTable.id, customerId)).for('key share')
                if(!customer) throw new CustomerGoneError()
            }

            // Locked in the same order as addStockEntries does, so prices and stock stay the same until this is saved
            const items = await tx.select({ id: itemTable.id, name: itemTable.name, unit: itemTable.unit, price: itemTable.price, cost: itemTable.cost, hasStock: itemTable.hasStock }).from(itemTable)
                .where(and(inArray(itemTable.id, lines.map((line) => line.itemId)), itemFilter)).orderBy(asc(itemTable.id)).for('update')
            // These only change together with their item, which is locked
            const itemUnits = await tx.select().from(itemUnitTable).where(inArray(itemUnitTable.itemId, lines.map((line) => line.itemId)))
            const sold = lines.map((line) => {
                const item = items.find((item) => item.id === line.itemId)
                const option = !item || line.unit === undefined || line.unit === item.unit ? item && { unit: item.unit, size: ownSize, price: item.price } : itemUnits.find((other) => other.itemId === item.id && other.unit === line.unit)
                if(!item || !option || option.price === null || toCents(option.price) !== toCents(line.price)) throw new SaleError(changedMessage)
                // A box that holds more or less than the cashier saw takes something else from the stock, also for the same price
                if(line.size !== undefined && toThousandths(option.size) !== toThousandths(line.size)) throw new SaleError(changedMessage)
                const ownQuantity = toOwnQuantity(line.quantity, option.size)
                if(ownQuantity === null) throw new SaleError(`${item.name}: ${inexactMessage(line.quantity, option.unit, item.unit)}`)
                return { ...item, unit: option.unit, unitSize: option.size, price: option.price, quantity: line.quantity, ownQuantity, cents: lineCents(line.quantity, option.price)! }
            })

            const tax = await selectTax(tx)
            const { total, taxAmount } = addTax(sold.reduce((sum, line) => sum + line.cents, BigInt(0)), tax)
            // The customer never pays something else than the screen said
            if(total !== toCents(shown.total) || taxAmount !== toCents(shown.taxAmount)) throw new SaleError(changedMessage)

            const settled = settlePayments(total, payments)
            if(settled.problem !== null) throw new SaleError(paymentProblems[settled.problem])
            const methods = await lockPaymentMethods(tx, 'forSales', payments.map((payment) => payment.method))
            if(!methods) throw new SaleError(methodGoneMessage)
            const paid = settled.parts.map(({ method, cents }) => ({ method, name: methods.find(({ key }) => key === method)!.name, amount: formatCents(cents) }))
            const amounts = { total: formatCents(total), received: formatCents(settled.received) }

            const [{ id }] = await tx.insert(saleTable).values({
                checkoutKey: key, locationId: location.id, customerId, date, ...amounts, taxMode: tax.mode, taxName: tax.name, taxRate: tax.rate, taxAmount: formatCents(taxAmount),
                shiftId: shift?.id, createdById: userId
            }).returning({ id: saleTable.id })
            await tx.insert(saleLineTable).values(sold.map((line, position) => ({ saleId: id, itemId: line.id, name: line.name, unit: line.unit, unitSize: line.unitSize, price: line.price, cost: line.hasStock ? null : line.cost, quantity: line.quantity, position })))
            await tx.insert(salePaymentTable).values(paid.map(({ method, amount }, position) => ({ saleId: id, method, amount, position })))
            // Services can be sold too, but have no stock
            await addStockEntries(tx, sold.filter((line) => line.hasStock).map((line) => ({
                itemId: line.id, locationId: location.id, type: 'sale' as const, quantity: `-${line.ownQuantity}`, date, reason: `Sale #${id}`, saleId: id, createdById: userId
            })))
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
