import { formatCents, toCents } from './amounts'
import { billStatus, billStatuses, type BillStatus } from './bill-options'
import type { Receipt } from './receipt-options'

export const invoiceRoute = '/invoice'

// Never saved, because it follows from the payments and the returns
export const invoiceStatuses = {
    ...billStatuses,
    // Everything came back, so there is nothing to pay
    returned: { label: 'Returned', variant: 'secondary' }
} as const

export type InvoiceStatus = keyof typeof invoiceStatuses

export const invoiceStatusNames = Object.keys(invoiceStatuses) as InvoiceStatus[]

// returned is what came back was sold for. refunded is the money that was given back for it, which is less when it wasn't paid yet.
export type InvoiceAmounts = { total: string, returned: string, paid: string, refunded: string }

// What the customer has to pay after the returns, and how much of it is paid. The helpers for supplier bills work with these too.
export const toBillAmounts = ({ total, returned, paid, refunded }: InvoiceAmounts) => ({
    amount: formatCents(toCents(total)! - toCents(returned)!),
    paid: formatCents(toCents(paid)! - toCents(refunded)!)
})

// isReturned is whether everything came back. That doesn't follow from the amounts, because something can be free.
export function invoiceStatus(invoice: InvoiceAmounts & { isReturned: boolean }): InvoiceStatus {
    const amounts = toBillAmounts(invoice)
    return invoice.isReturned ? 'returned' : billStatus(amounts) satisfies BillStatus
}

// What a return does to an invoice: first it takes off what is left to pay, and only the rest is given back
export function splitRefund(total: string, left: string){
    const [totalCents, leftCents] = [toCents(total)!, toCents(left)!]
    const refund = totalCents > leftCents ? totalCents - leftCents : BigInt(0)
    return { refund: formatCents(refund), takenOff: formatCents(totalCents - refund) }
}

// The unit is empty for the one of the item
export type InvoiceLineValues = { itemId: string, unit: string, quantity: string, price: string }

export type InvoiceValues = { invoiceKey: string, customerId: string, locationId: string, date: string, dueDate: string, note: string, lines: InvoiceLineValues[] }

// What can still be changed later
export type InvoiceEditValues = { dueDate: string, note: string }

// Everything that is on the paper
export type PrintableInvoice = InvoiceAmounts & Pick<Receipt, 'id' | 'date' | 'company' | 'currency' | 'location' | 'lines' | 'taxMode' | 'taxName' | 'taxRate' | 'taxAmount'> & {
    dueDate: string
    note: string
    // As on the Customers page now. Empty for what isn't filled in.
    customer: { name: string, address: string, phone: string, email: string }
}
