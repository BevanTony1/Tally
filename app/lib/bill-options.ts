import { addDays, format, isValid, parseISO } from 'date-fns'
import { formatCents, toCents } from './amounts'

export const billRoute = '/bill'

// How a supplier or an expense is paid. The key is what gets saved in bill_payments.method and expenses.method, so don't rename keys that are in use.
// Apart from the payment methods of sales, because customers can't pay with all of these.
export const billPaymentMethods = {
    cash: { label: 'Cash' },
    bank: { label: 'Bank transfer' },
    check: { label: 'Check' },
    card: { label: 'Card' },
    ewallet: { label: 'E-wallet' }
}

export type BillPaymentMethod = keyof typeof billPaymentMethods

export const billPaymentMethodNames = Object.keys(billPaymentMethods) as BillPaymentMethod[]

// Never saved, because it follows from the payments
export const billStatuses = {
    unpaid: { label: 'Unpaid', variant: 'outline' },
    partial: { label: 'Partly paid', variant: 'orange' },
    paid: { label: 'Paid', variant: 'default' }
} as const

export type BillStatus = keyof typeof billStatuses

export const billStatusNames = Object.keys(billStatuses) as BillStatus[]

type BillAmounts = { amount: string, paid: string }

const leftCents = ({ amount, paid }: BillAmounts) => toCents(amount)! - toCents(paid)!

export const billLeft = (bill: BillAmounts) => formatCents(leftCents(bill))

// A bill of 0, for a delivery that was free, has nothing left to pay either
export function billStatus(bill: BillAmounts): BillStatus {
    if(leftCents(bill) <= BigInt(0)) return 'paid'
    return toCents(bill.paid)! > BigInt(0) ? 'partial' : 'unpaid'
}

// From the day after the due date, until it is paid. today is null while it isn't known, which is on the server.
export const isOverdue = (bill: BillAmounts & { dueDate: string }, today: string | null) => today !== null && bill.dueDate < today && billStatus(bill) !== 'paid'

export const sumAmounts = (amounts: string[]) => formatCents(amounts.reduce((total, amount) => total + toCents(amount)!, BigInt(0)))

// The due date of a bill from a supplier with payment terms. Empty without terms or a usable date.
export function termsDueDate(billDate: string, paymentTerms: number | null){
    const date = parseISO(billDate)
    return paymentTerms !== null && isValid(date) ? format(addDays(date, paymentTerms), 'yyyy-MM-dd') : ''
}

export const maxPaymentTerms = 365

// The form has a checkbox for each delivery, named with this and the id of the receipt
export const receiptPrefix = 'receipt-'
