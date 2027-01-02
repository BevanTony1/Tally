'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { invoicePaymentTable, invoiceTable, saleLineTable, saleTable, shiftTable } from '@/db/schema'
import { selectNeedsShift } from '@/app/lib/accounting'
import { positiveAmountSchema } from '@/app/lib/amount-schema'
import { formatAmount, toCents } from '@/app/lib/amounts'
import type { PaymentFormState, PaymentValues } from '@/app/actions/bills'
import { getCompany } from '@/app/lib/company'
import { getPageAccess, quotableItem, verifyPageAccess } from '@/app/lib/dal'
import { invoiceRoute, type InvoiceEditValues, type InvoiceValues } from '@/app/lib/invoice-options'
import { lockInvoice } from '@/app/lib/invoices'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { cashKey, methodGoneMessage } from '@/app/lib/payment-options'
import { quotationRoute } from '@/app/lib/quotation-options'
import { lockQuotation } from '@/app/lib/quotations'
import { idTextSchema, noteSchema, parseSaleLines, readNote, saleLinesSchema, toErrors, type FormErrors } from '@/app/lib/sale-line-schemas'
import { findAmountProblem, hasSameLines, insertSale, lockCustomer, prepareSale, SaleError } from '@/app/lib/sales'
import { shiftChangedMessage } from '@/app/lib/shift-options'
import { selectOpenShift } from '@/app/lib/shifts'
import { StockError } from '@/app/lib/stock'
import { dateSchema, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)
const goneMessage = 'This invoice no longer exists'
const outdatedMessage = 'Could not save. Reload the page and try again.'

export type NewInvoiceFormState = { message?: string, errors?: FormErrors<InvoiceValues>, inputs: InvoiceValues } | null
export type InvoiceFormState = { success?: boolean, message?: string, errors?: FormErrors<InvoiceEditValues>, inputs: InvoiceEditValues } | null

// Empty isn't today here
const dueDateSchema = z.string().min(1, 'Choose a due date').pipe(dateSchema)
const dueDateMessage = 'Due date can\'t be before the invoice date'

const newInvoiceSchema = z.object({
    invoiceKey: z.uuid(),
    customerId: idTextSchema('Choose a customer'),
    locationId: locationIdSchema,
    date: pastDateSchema,
    dueDate: dueDateSchema,
    note: noteSchema,
    lines: saleLinesSchema,
    quotationId: z.string().transform((id) => id || null).pipe(idTextSchema('Could not save').nullable())
}).refine((invoice) => invoice.dueDate >= invoice.date, { path: ['dueDate'], message: dueDateMessage })

// Sells the items, to be paid later
export async function createInvoice(prevState: NewInvoiceFormState, formData: FormData): Promise<NewInvoiceFormState> {
    const { userId, itemFilter } = await verifyPageAccess(invoiceRoute, 'canCreate')

    const getText = (name: string) => String(formData.get(name) ?? '')
    const lineInputs = parseSaleLines(formData.get('lines'))
    const inputs: InvoiceValues = {
        invoiceKey: getText('invoiceKey'), customerId: getText('customerId'), locationId: getText('locationId'), date: getText('date'), dueDate: getText('dueDate'),
        note: readNote(formData), lines: lineInputs ?? [], quotationId: getText('quotationId')
    }
    if(!lineInputs) return { message: 'Could not save', inputs }
    const parsedData = newInvoiceSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors = toErrors<InvoiceValues>(parsedData.error)
        return { message: errors.invoiceKey || errors.quotationId ? 'Could not save' : undefined, errors, inputs }
    }

    const { invoiceKey, customerId, locationId, date, dueDate, note, lines, quotationId } = parsedData.data
    if(quotationId !== null && !await getPageAccess(quotationRoute)) return { message: 'Your role can\'t open quotations', inputs }
    const { currency } = await getCompany()
    let result: { savedId: number, isChanged?: boolean } | { message?: string, errors?: FormErrors<InvoiceValues> }
    try {
        result = await db.transaction(async (tx): Promise<typeof result> => {
            // The same form can arrive twice, when the answer to the first one got lost. The second one waits here for the first.
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${invoiceKey}, 0))`)
            const [earlier] = await tx.select({ saleId: saleTable.id, createdById: saleTable.createdById, customerId: saleTable.customerId, locationId: saleTable.locationId, date: saleTable.date, id: invoiceTable.id, dueDate: invoiceTable.dueDate, note: invoiceTable.note, quotationId: invoiceTable.quotationId })
                .from(saleTable).leftJoin(invoiceTable, eq(invoiceTable.saleId, saleTable.id)).where(eq(saleTable.checkoutKey, invoiceKey)).limit(1)
            if(earlier){
                if(earlier.id === null || earlier.createdById !== userId) return { message: outdatedMessage }
                const saved = await tx.select({ itemId: saleLineTable.itemId, unit: saleLineTable.unit, quantity: saleLineTable.quantity, price: saleLineTable.price }).from(saleLineTable).where(eq(saleLineTable.saleId, earlier.saleId))
                const isSame = earlier.customerId === customerId && (locationId === null || earlier.locationId === locationId) && earlier.date === date && earlier.dueDate === dueDate && earlier.note === note && earlier.quotationId === quotationId && hasSameLines(saved, lines)
                return { savedId: earlier.id, isChanged: !isSame }
            }

            // Locked first, so it can't be changed, deleted or invoiced by someone else until this is saved
            if(quotationId !== null){
                const quotation = await lockQuotation(tx, quotationId)
                if(!quotation) return { message: 'This quotation no longer exists' }
                if(quotation.invoiceId !== null) return { message: `Invoice #${quotation.invoiceId} was made from this quotation already` }
                if(quotation.customerId !== customerId) return { message: 'The customer of this quotation was changed meanwhile. Reload the page and try again.' }
            }
            const location = await findLocation(tx, locationId)
            if(!await lockCustomer(tx, customerId)) return { errors: { customerId: 'This customer no longer exists' } }
            const prepared = await prepareSale(tx, { lines, itemFilter: quotableItem(itemFilter, quotationId), canSetPrice: true })
            const problem = findAmountProblem(prepared, { total: getText('total'), taxAmount: getText('taxAmount') }, currency)
            if(problem) return { message: problem }

            const saleId = await insertSale(tx, prepared, { checkoutKey: invoiceKey, locationId: location.id, customerId, date, received: '0', createdById: userId })
            // Last, so an invoice that is refused for its stock doesn't use up a number
            const [{ id }] = await tx.insert(invoiceTable).values({ saleId, quotationId, dueDate, note }).returning({ id: invoiceTable.id })
            return { savedId: id }
        })
    } catch (error) {
        if(!(error instanceof SaleError || error instanceof StockError)) throw error
        result = { message: error.message }
    }

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if(!('savedId' in result)) return { ...result, inputs }
    // Changed after sending it, so don't pretend that this was saved
    await setToast(result.isChanged ? 'This invoice was added already, without your last changes' : 'Invoice added')
    redirect(`${invoiceRoute}/${result.savedId}`)
}

const invoiceSchema = z.object({ dueDate: dueDateSchema, note: noteSchema })

// What was sold stays as it is. To correct that, the items have to come back.
export async function saveInvoice(invoiceId: number, prevState: InvoiceFormState, formData: FormData): Promise<InvoiceFormState> {
    await verifyPageAccess(invoiceRoute, 'canEdit')

    const inputs: InvoiceEditValues = { dueDate: String(formData.get('dueDate') ?? ''), note: readNote(formData) }
    const parsedId = idSchema.safeParse(invoiceId)
    if(!parsedId.success) return { message: 'Could not save', inputs }
    const parsedData = invoiceSchema.safeParse(inputs)
    if(!parsedData.success) return { errors: toErrors<InvoiceEditValues>(parsedData.error), inputs }

    const values = parsedData.data
    const problem = await db.transaction(async (tx): Promise<{ message?: string, errors?: FormErrors<InvoiceEditValues> } | null> => {
        const invoice = await lockInvoice(tx, parsedId.data)
        if(!invoice) return { message: goneMessage }
        if(values.dueDate < invoice.date) return { errors: { dueDate: dueDateMessage } }
        await tx.update(invoiceTable).set(values).where(eq(invoiceTable.id, invoice.id))
        return null
    })

    revalidatePath('/', 'layout')
    if(problem) return { ...problem, inputs }
    await setToast('Invoice saved')
    return { success: true, inputs }
}

const paymentSchema = z.object({
    paymentKey: z.uuid(),
    date: pastDateSchema,
    amount: positiveAmountSchema,
    method: z.string().min(1, 'Choose how it was paid').max(50, 'Choose how it was paid'),
    note: z.string().trim().max(255, 'Note is too long')
})

export async function addInvoicePayment(invoiceId: number, prevState: PaymentFormState, formData: FormData): Promise<PaymentFormState> {
    const { userId } = await verifyPageAccess(invoiceRoute, 'canEdit')

    const getText = (name: string) => String(formData.get(name) ?? '')
    const inputs: PaymentValues = { paymentKey: getText('paymentKey'), date: getText('date'), amount: getText('amount'), method: getText('method'), note: getText('note') }
    const parsedId = idSchema.safeParse(invoiceId)
    if(!parsedId.success) return { message: 'Could not save', inputs }
    const parsedData = paymentSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors = toErrors<PaymentValues>(parsedData.error)
        return { message: errors.paymentKey ? 'Could not save' : undefined, errors, inputs }
    }

    const values = parsedData.data
    const { currency } = await getCompany()
    // A toast is for when the form is gone or starts over, because a message in it wouldn't be seen
    const problem = await db.transaction(async (tx): Promise<{ toast?: string, message?: string, errors?: FormErrors<PaymentValues> } | null> => {
        const invoice = await lockInvoice(tx, parsedId.data)
        if(!invoice) return { message: goneMessage }
        // The same form can arrive twice, when the answer to the first one got lost
        const [earlier] = await tx.select().from(invoicePaymentTable).where(eq(invoicePaymentTable.paymentKey, values.paymentKey)).limit(1)
        if(earlier && (earlier.invoiceId !== invoice.id || earlier.createdById !== userId)) return { message: outdatedMessage }
        if(earlier){
            const isSame = (Object.keys(values) as (keyof typeof values)[]).every((key) => earlier[key] === values[key])
            // Changed after sending it, so don't pretend that this was saved
            return isSame ? null : { toast: `A payment of ${formatAmount(earlier.amount, currency)} was saved already. Check the payments before you add more.` }
        }
        const left = toCents(invoice.left)!
        if(left <= BigInt(0)) return { toast: 'Nothing is left to pay on this invoice' }
        if(toCents(values.amount)! > left) return { errors: { amount: `Only ${formatAmount(invoice.left, currency)} is left to pay` } }
        if(!await lockPaymentMethods(tx, 'forSales', [values.method])) return { errors: { method: methodGoneMessage } }

        // Locked, so it can't be closed until this is saved
        const shift = await selectOpenShift(tx, userId, true)
        if(values.method === cashKey){
            // The form said whether the cash counts for a drawer
            if(formData.has('shiftId') && getText('shiftId') !== String(shift?.id ?? '')) return { message: shiftChangedMessage }
            if(!shift && await selectNeedsShift(tx)) return { errors: { method: 'Open a shift before you take cash.' } }
        }
        await tx.insert(invoicePaymentTable).values({ ...values, invoiceId: invoice.id, shiftId: shift?.id, createdById: userId })
        return null
    })

    revalidatePath('/', 'layout')
    if(problem){
        const { toast, ...shown } = problem
        if(toast) await setToast(toast)
        return { ...shown, inputs }
    }
    await setToast(`Payment of ${formatAmount(values.amount, currency)} added`)
    return { success: true, inputs }
}

// For a payment that was a mistake
export async function removeInvoicePayment(paymentId: number): Promise<void> {
    await verifyPageAccess(invoiceRoute, 'canDelete')

    const id = idSchema.parse(paymentId)
    const message = await db.transaction(async (tx) => {
        const goneText = 'This payment was removed already'
        const [found] = await tx.select({ invoiceId: invoicePaymentTable.invoiceId }).from(invoicePaymentTable).where(eq(invoicePaymentTable.id, id)).limit(1)
        const invoice = found && await lockInvoice(tx, found.invoiceId)
        // Again, because someone else can have removed it while this waited
        const [payment] = invoice ? await tx.select({ amount: invoicePaymentTable.amount, shiftId: invoicePaymentTable.shiftId }).from(invoicePaymentTable).where(eq(invoicePaymentTable.id, id)).limit(1) : []
        if(!invoice || !payment) return goneText
        if(toCents(invoice.paid)! - toCents(payment.amount)! < toCents(invoice.refunded)!) return 'Money of this payment was given back with a return, so it can\'t be removed'
        if(payment.shiftId !== null){
            // Locked, so it can't be closed until this is removed
            const [shift] = await tx.select({ closedAt: shiftTable.closedAt }).from(shiftTable).where(eq(shiftTable.id, payment.shiftId)).for('share')
            if(shift?.closedAt) return `Shift #${payment.shiftId} was closed with this payment, so it can't be removed`
        }
        await tx.delete(invoicePaymentTable).where(eq(invoicePaymentTable.id, id))
        return 'Payment removed'
    })
    revalidatePath('/', 'layout')
    await setToast(message)
}
