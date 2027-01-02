'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { invoicePaymentTable, invoiceTable, saleLineTable, saleTable, shiftTable } from '@/db/schema'
import { selectNeedsShift } from '@/app/lib/accounting'
import { positiveAmountSchema } from '@/app/lib/amount-schema'
import { formatAmount, formatCents, toCents, toThousandths } from '@/app/lib/amounts'
import type { PaymentFormState, PaymentValues } from '@/app/actions/bills'
import { getCompany } from '@/app/lib/company'
import { verifyPageAccess } from '@/app/lib/dal'
import { invoiceRoute, type InvoiceEditValues, type InvoiceValues } from '@/app/lib/invoice-options'
import { lockInvoice } from '@/app/lib/invoices'
import { unitNames } from '@/app/lib/item-options'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { cashKey, methodGoneMessage } from '@/app/lib/payment-options'
import { insertSale, lockCustomer, prepareSale, SaleError } from '@/app/lib/sales'
import { shiftChangedMessage } from '@/app/lib/shift-options'
import { selectOpenShift } from '@/app/lib/shifts'
import { StockError } from '@/app/lib/stock'
import { dateSchema, pastDateSchema, quantitySchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)
const idTextSchema = (message: string) => z.string().regex(/^[1-9]\d{0,8}$/, message).transform(Number)

const goneMessage = 'This invoice no longer exists'
const outdatedMessage = 'Could not save. Reload the page and try again.'

type FormErrors<T> = { [Key in keyof T]?: string }

export type NewInvoiceFormState = { message?: string, errors?: FormErrors<InvoiceValues>, inputs: InvoiceValues } | null
export type InvoiceFormState = { success?: boolean, message?: string, errors?: FormErrors<InvoiceEditValues>, inputs: InvoiceEditValues } | null

// Empty isn't today here
const dueDateSchema = z.string().min(1, 'Choose a due date').pipe(dateSchema)
const noteSchema = z.string().trim().max(5000, 'Note is too long')
const dueDateMessage = 'Due date can\'t be before the invoice date'

// What the form sent, before checking what is in it
const lineInputsSchema = z.array(z.object({ itemId: z.string().max(20), unit: z.string().max(50), quantity: z.string().max(50), price: z.string().max(50), size: z.string().max(50).optional() })).max(500)

const newInvoiceSchema = z.object({
    invoiceKey: z.uuid(),
    customerId: idTextSchema('Choose a customer'),
    locationId: locationIdSchema,
    date: pastDateSchema,
    dueDate: dueDateSchema,
    note: noteSchema,
    lines: z.array(z.object({
        itemId: idTextSchema('Choose an item'),
        unit: z.string().transform((unit) => unit || undefined).pipe(z.enum(unitNames, 'Choose a unit').optional()),
        size: z.string().regex(/^\d{1,11}(\.\d{1,3})?$/).optional(),
        quantity: quantitySchema,
        price: z.string().trim().min(1, 'Price is required').regex(/^\d{1,10}(\.\d{1,2})?$/, 'Price must be a number like 12.50')
    })).min(1, 'Add at least one item').refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length, 'The same item is in here twice')
}).refine((invoice) => invoice.dueDate >= invoice.date, { path: ['dueDate'], message: dueDateMessage })

function parseLines(text: FormDataEntryValue | null){
    try {
        return lineInputsSchema.safeParse(JSON.parse(String(text))).data
    } catch {
        return undefined
    }
}

// Only the first problem of each input, and for lines which one it is about
function toErrors<T>({ issues }: z.ZodError){
    const errors: FormErrors<T> = {}
    for(const { path: [field, index], message } of issues) errors[field as keyof T] ??= typeof index === 'number' ? `Line ${index + 1}: ${message}` : message
    return errors
}

// Forms send line breaks as \r\n
const readNote = (formData: FormData) => String(formData.get('note') ?? '').replaceAll('\r\n', '\n')

// Sells the items, to be paid later
export async function createInvoice(prevState: NewInvoiceFormState, formData: FormData): Promise<NewInvoiceFormState> {
    const { userId, itemFilter } = await verifyPageAccess(invoiceRoute, 'canCreate')

    const getText = (name: string) => String(formData.get(name) ?? '')
    const lineInputs = parseLines(formData.get('lines'))
    const inputs: InvoiceValues = {
        invoiceKey: getText('invoiceKey'), customerId: getText('customerId'), locationId: getText('locationId'), date: getText('date'), dueDate: getText('dueDate'),
        note: readNote(formData), lines: lineInputs ?? []
    }
    if(!lineInputs) return { message: 'Could not save', inputs }
    const parsedData = newInvoiceSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors = toErrors<InvoiceValues>(parsedData.error)
        return { message: errors.invoiceKey ? 'Could not save' : undefined, errors, inputs }
    }

    const { invoiceKey, customerId, locationId, date, dueDate, note, lines } = parsedData.data
    const { currency } = await getCompany()
    let result: { savedId: number, isChanged?: boolean } | { message?: string, errors?: FormErrors<InvoiceValues> }
    try {
        result = await db.transaction(async (tx): Promise<typeof result> => {
            // The same form can arrive twice, when the answer to the first one got lost. The second one waits here for the first.
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${invoiceKey}, 0))`)
            const [earlier] = await tx.select({ saleId: saleTable.id, createdById: saleTable.createdById, customerId: saleTable.customerId, locationId: saleTable.locationId, date: saleTable.date, id: invoiceTable.id, dueDate: invoiceTable.dueDate, note: invoiceTable.note })
                .from(saleTable).leftJoin(invoiceTable, eq(invoiceTable.saleId, saleTable.id)).where(eq(saleTable.checkoutKey, invoiceKey)).limit(1)
            if(earlier){
                if(earlier.id === null || earlier.createdById !== userId) return { message: outdatedMessage }
                const saved = await tx.select({ itemId: saleLineTable.itemId, unit: saleLineTable.unit, quantity: saleLineTable.quantity, price: saleLineTable.price }).from(saleLineTable).where(eq(saleLineTable.saleId, earlier.saleId))
                const isSame = earlier.customerId === customerId && (locationId === null || earlier.locationId === locationId) && earlier.date === date && earlier.dueDate === dueDate && earlier.note === note && saved.length === lines.length
                    && lines.every((line) => saved.some(({ itemId, unit, quantity, price }) => itemId === line.itemId && (line.unit === undefined || unit === line.unit) && toThousandths(quantity) === toThousandths(line.quantity) && toCents(price) === toCents(line.price)))
                return { savedId: earlier.id, isChanged: !isSame }
            }

            const location = await findLocation(tx, locationId)
            if(!await lockCustomer(tx, customerId)) return { errors: { customerId: 'This customer no longer exists' } }
            const prepared = await prepareSale(tx, { lines, itemFilter, canSetPrice: true })
            // Nobody asks for something else than the screen said. Without JavaScript it couldn't say so before.
            if(prepared.total !== toCents(getText('total'))) return { message: `The total is ${formatAmount(formatCents(prepared.total), currency)}. Check it, and press Submit again.` }
            // A tax that is included in the prices can change without changing the total
            if(prepared.taxAmount !== toCents(getText('taxAmount'))) return { message: `The tax is ${formatAmount(formatCents(prepared.taxAmount), currency)}. Check it, and press Submit again.` }

            const saleId = await insertSale(tx, prepared, { checkoutKey: invoiceKey, locationId: location.id, customerId, date, received: '0', createdById: userId })
            // Last, so an invoice that is refused for its stock doesn't use up a number
            const [{ id }] = await tx.insert(invoiceTable).values({ saleId, dueDate, note }).returning({ id: invoiceTable.id })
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
