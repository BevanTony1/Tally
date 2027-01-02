'use server'

import * as z from 'zod'
import { asc, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { billPaymentTable, billReceiptTable, billTable, purchaseOrderTable, receiptTable, supplierTable } from '@/db/schema'
import { amountSchema, positiveAmountSchema } from '@/app/lib/amount-schema'
import { formatAmount, formatCents, toCents } from '@/app/lib/amounts'
import { billRoute, receiptPrefix } from '@/app/lib/bill-options'
import { getCompany } from '@/app/lib/company'
import { verifyPageAccess, type Transaction } from '@/app/lib/dal'
import { isUniqueViolation } from '@/app/lib/db-errors'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { methodGoneMessage } from '@/app/lib/payment-options'
import { dateSchema, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const goneMessage = 'This bill no longer exists'
const outdatedMessage = 'Could not save. Reload the page and try again.'
const sameNumberMessage = 'This supplier already has a bill with this number'

// What can still be changed after adding a bill
export type BillValues = { number: string, billDate: string, dueDate: string, amount: string, note: string }

export type NewBillValues = BillValues & {
    billKey: string, supplierId: string
    // By the id of the receipt
    receipts: Record<string, boolean>
}

type FormErrors<T> = { [Key in keyof T]?: string }

export type BillFormState = { success?: boolean, message?: string, errors?: FormErrors<BillValues>, inputs: BillValues } | null
export type NewBillFormState = { message?: string, errors?: FormErrors<NewBillValues>, inputs: NewBillValues } | null

const billFields = {
    number: z.string().trim().max(100, 'Bill number is too long'),
    billDate: dateSchema,
    // Empty isn't today here
    dueDate: z.string().min(1, 'Choose a due date').pipe(dateSchema),
    amount: amountSchema('Amount is required'),
    note: z.string().trim().max(5000, 'Note is too long')
}

const isDueAfterBill = (bill: { billDate: string, dueDate: string }) => bill.dueDate >= bill.billDate
const dueDateProblem = { path: ['dueDate'], message: 'Due date can\'t be before the bill date' }

const billSchema = z.object(billFields).refine(isDueAfterBill, dueDateProblem)

const newBillSchema = z.object({
    ...billFields,
    billKey: z.uuid(),
    supplierId: z.string().regex(/^[1-9]\d{0,8}$/, 'Choose a supplier').transform(Number),
    receipts: z.record(z.string().regex(/^[1-9]\d{0,8}$/), z.boolean()).transform((receipts) => Object.keys(receipts).map(Number).sort((first, second) => first - second))
        .refine((ids) => ids.length > 0, 'Choose at least one delivery').refine((ids) => ids.length <= 500, 'Choose 500 deliveries at most')
}).refine(isDueAfterBill, dueDateProblem)

const readBillValues = (formData: FormData): BillValues => ({
    number: String(formData.get('number') ?? ''),
    billDate: String(formData.get('billDate') ?? ''),
    dueDate: String(formData.get('dueDate') ?? ''),
    amount: String(formData.get('amount') ?? ''),
    // Forms send line breaks as \r\n
    note: String(formData.get('note') ?? '').replaceAll('\r\n', '\n')
})

// Only the first problem of each input
function toErrors<T>({ issues }: z.ZodError){
    const errors: FormErrors<T> = {}
    for(const { path: [field], message } of issues) errors[field as keyof T] ??= message
    return errors
}

export async function createBill(prevState: NewBillFormState, formData: FormData): Promise<NewBillFormState> {
    const { userId } = await verifyPageAccess(billRoute, 'canCreate')

    const inputs: NewBillValues = {
        ...readBillValues(formData),
        billKey: String(formData.get('billKey') ?? ''),
        supplierId: String(formData.get('supplierId') ?? ''),
        receipts: Object.fromEntries([...formData.keys()].filter((name) => name.startsWith(receiptPrefix)).map((name) => [name.slice(receiptPrefix.length), true]))
    }
    const parsedData = newBillSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors = toErrors<NewBillValues>(parsedData.error)
        return { message: errors.billKey ? 'Could not save' : undefined, errors, inputs }
    }

    const { receipts: receiptIds, ...values } = parsedData.data
    let result: { savedId: number, isChanged?: boolean } | { message?: string, errors?: FormErrors<NewBillValues> }
    try {
        result = await db.transaction(async (tx): Promise<typeof result> => {
            // One bill at a time for each supplier, so two people can't add the same delivery. Purchase orders can still be saved meanwhile.
            const [supplier] = await tx.select({ id: supplierTable.id }).from(supplierTable).where(eq(supplierTable.id, values.supplierId)).for('no key update')
            if(!supplier) return { errors: { supplierId: 'This supplier no longer exists' } }

            // The same form can arrive twice, when the answer to the first one got lost
            const [earlier] = await tx.select().from(billTable).where(eq(billTable.billKey, values.billKey)).limit(1)
            if(earlier){
                if(earlier.createdById !== userId) return { message: outdatedMessage }
                const saved = await tx.select({ id: billReceiptTable.receiptId }).from(billReceiptTable).where(eq(billReceiptTable.billId, earlier.id)).orderBy(asc(billReceiptTable.receiptId))
                const isSame = (Object.keys(values) as (keyof typeof values)[]).every((key) => earlier[key] === values[key]) && saved.map(({ id }) => id).join() === receiptIds.join()
                return { savedId: earlier.id, isChanged: !isSame }
            }

            const receipts = await tx.select({ id: receiptTable.id, supplierId: purchaseOrderTable.supplierId, billId: billReceiptTable.billId }).from(receiptTable)
                .innerJoin(purchaseOrderTable, eq(receiptTable.orderId, purchaseOrderTable.id)).leftJoin(billReceiptTable, eq(billReceiptTable.receiptId, receiptTable.id))
                .where(inArray(receiptTable.id, receiptIds)).orderBy(asc(receiptTable.id))
            if(receipts.length < receiptIds.length || receipts.some((receipt) => receipt.supplierId !== supplier.id)) return { errors: { receipts: 'Choose deliveries of this supplier' } }
            const billed = receipts.find((receipt) => receipt.billId !== null)
            if(billed) return { errors: { receipts: `Receipt #${billed.id} is on bill #${billed.billId} already` } }

            const [bill] = await tx.insert(billTable).values({ ...values, createdById: userId }).returning({ id: billTable.id })
            await tx.insert(billReceiptTable).values(receiptIds.map((receiptId) => ({ receiptId, billId: bill.id })))
            return { savedId: bill.id }
        })
    } catch (error) {
        if(!isUniqueViolation(error)) throw error
        result = { errors: { number: sameNumberMessage } }
    }

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if(!('savedId' in result)) return { ...result, inputs }
    // Changed after sending it, so don't pretend that this was saved
    await setToast(result.isChanged ? 'This bill was added already, without your last changes' : 'Bill added')
    redirect(`${billRoute}/${result.savedId}`)
}

// Locked, so payments and changes wait for each other. Undefined when it was deleted.
async function lockBill(tx: Transaction, billId: number){
    const [bill] = await tx.select({ id: billTable.id, amount: billTable.amount }).from(billTable).where(eq(billTable.id, billId)).for('update')
    if(!bill) return undefined
    const [{ paid }] = await tx.select({ paid: sql<string>`coalesce(sum(${billPaymentTable.amount}), 0.00)::text` }).from(billPaymentTable).where(eq(billPaymentTable.billId, billId))
    return { ...bill, paid }
}

// The supplier and the deliveries stay as they are. To change those, the bill has to be deleted and added again.
export async function saveBill(billId: number, prevState: BillFormState, formData: FormData): Promise<BillFormState> {
    await verifyPageAccess(billRoute, 'canEdit')

    const inputs = readBillValues(formData)
    const parsedId = idSchema.safeParse(billId)
    if(!parsedId.success) return { message: 'Could not save', inputs }
    const parsedData = billSchema.safeParse(inputs)
    if(!parsedData.success) return { errors: toErrors<BillValues>(parsedData.error), inputs }

    const values = parsedData.data
    const { currency } = await getCompany()
    let problem: { message?: string, errors?: FormErrors<BillValues> } | null
    try {
        problem = await db.transaction(async (tx): Promise<typeof problem> => {
            const bill = await lockBill(tx, parsedId.data)
            if(!bill) return { message: goneMessage }
            if(toCents(values.amount)! < toCents(bill.paid)!) return { errors: { amount: `${formatAmount(bill.paid, currency)} was paid already, so it can't be less than that` } }
            await tx.update(billTable).set(values).where(eq(billTable.id, bill.id))
            return null
        })
    } catch (error) {
        if(!isUniqueViolation(error)) throw error
        problem = { errors: { number: sameNumberMessage } }
    }

    revalidatePath('/', 'layout')
    if(problem) return { ...problem, inputs }
    await setToast('Bill saved')
    return { success: true, inputs }
}

// Its deliveries have no bill again after this
export async function deleteBill(billId: number): Promise<void> {
    await verifyPageAccess(billRoute, 'canDelete')

    const id = idSchema.parse(billId)
    const result = await db.transaction(async (tx) => {
        const bill = await lockBill(tx, id)
        if(!bill) return 'gone'
        // By the payments and not the amount, because those are what refers to it
        if(await tx.$count(billPaymentTable, eq(billPaymentTable.billId, id)) > 0) return 'paid'
        await tx.delete(billTable).where(eq(billTable.id, id))
        return 'deleted'
    })
    revalidatePath('/', 'layout')
    if(result === 'paid'){
        // Stays on the bill
        await setToast('This bill has payments, so it can\'t be deleted')
        return
    }
    if(result === 'deleted') await setToast('Bill deleted')
    redirect(billRoute)
}

export type PaymentValues = { paymentKey: string, date: string, amount: string, method: string, note: string }

export type PaymentFormState = {
    success?: boolean
    message?: string
    errors?: FormErrors<PaymentValues>
    inputs: PaymentValues
} | null

const paymentSchema = z.object({
    paymentKey: z.uuid(),
    date: pastDateSchema,
    amount: positiveAmountSchema,
    method: z.string().min(1, 'Choose how it was paid').max(50, 'Choose how it was paid'),
    note: z.string().trim().max(255, 'Note is too long')
})

export async function addPayment(billId: number, prevState: PaymentFormState, formData: FormData): Promise<PaymentFormState> {
    const { userId } = await verifyPageAccess(billRoute, 'canEdit')

    const inputs: PaymentValues = {
        paymentKey: String(formData.get('paymentKey') ?? ''),
        date: String(formData.get('date') ?? ''),
        amount: String(formData.get('amount') ?? ''),
        method: String(formData.get('method') ?? ''),
        note: String(formData.get('note') ?? '')
    }
    const parsedId = idSchema.safeParse(billId)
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
        const bill = await lockBill(tx, parsedId.data)
        if(!bill) return { message: goneMessage }
        // The same form can arrive twice, when the answer to the first one got lost
        const [earlier] = await tx.select().from(billPaymentTable).where(eq(billPaymentTable.paymentKey, values.paymentKey)).limit(1)
        if(earlier && (earlier.billId !== bill.id || earlier.createdById !== userId)) return { message: outdatedMessage }
        if(earlier){
            const isSame = (Object.keys(values) as (keyof typeof values)[]).every((key) => earlier[key] === values[key])
            // Changed after sending it, so don't pretend that this was saved
            return isSame ? null : { toast: `A payment of ${formatAmount(earlier.amount, currency)} was saved already. Check the payments before you add more.` }
        }
        const left = toCents(bill.amount)! - toCents(bill.paid)!
        if(left <= BigInt(0)) return { toast: 'This bill is paid already' }
        if(toCents(values.amount)! > left) return { errors: { amount: `Only ${formatAmount(formatCents(left), currency)} is left to pay` } }
        if(!await lockPaymentMethods(tx, 'forPurchases', [values.method])) return { errors: { method: methodGoneMessage } }
        await tx.insert(billPaymentTable).values({ ...values, billId: bill.id, createdById: userId })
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
export async function removePayment(paymentId: number): Promise<void> {
    await verifyPageAccess(billRoute, 'canDelete')

    const removed = await db.delete(billPaymentTable).where(eq(billPaymentTable.id, idSchema.parse(paymentId))).returning({ id: billPaymentTable.id })
    revalidatePath('/', 'layout')
    await setToast(removed.length > 0 ? 'Payment removed' : 'This payment was removed already')
}
