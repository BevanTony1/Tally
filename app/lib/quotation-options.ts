import type { Receipt } from './receipt-options'
import type { SaleLineValues, SavedSaleLine } from './sale-line-options'
import { noTax, type Tax, type TaxedTotal } from './tax-options'

export const quotationRoute = '/quotation'

// Never saved, because it follows from the date and the invoice
export const quotationStatuses = {
    open: { label: 'Open', variant: 'outline' },
    expired: { label: 'Expired', variant: 'orange' },
    invoiced: { label: 'Invoiced', variant: 'default' }
} as const

export type QuotationStatus = keyof typeof quotationStatuses

export const quotationStatusNames = Object.keys(quotationStatuses) as QuotationStatus[]

// Expired from the day after it was valid. today is null while it isn't known, which is on the server.
export function quotationStatus({ invoiceId, validUntil }: { invoiceId: number | null, validUntil: string }, today: string | null): QuotationStatus {
    if(invoiceId !== null) return 'invoiced'
    return today !== null && validUntil < today ? 'expired' : 'open'
}

export type QuotationValues = { quotationKey: string, customerId: string, date: string, validUntil: string, note: string, lines: SaleLineValues[] }

// What the form of an invoice starts with
export type QuotationForInvoice = TaxedTotal & { id: number, customerId: number, customer: string, validUntil: string, note: string, lines: SavedSaleLine[] }

const taxText = ({ mode, name, rate }: Tax) => JSON.stringify(mode === 'none' ? noTax : { mode, name, rate: Number(rate) })

// Whether the tax settings were changed since the quotation was saved
export const hasOtherTax = ({ taxMode, taxName, taxRate }: Pick<TaxedTotal, 'taxMode' | 'taxName' | 'taxRate'>, tax: Tax) => taxText({ mode: taxMode, name: taxName, rate: taxRate }) !== taxText(tax)

// Everything that is on the paper
export type PrintableQuotation = TaxedTotal & Pick<Receipt, 'id' | 'date' | 'company' | 'currency' | 'lines'> & {
    validUntil: string
    note: string
    // As on the Customers page now. Empty for what isn't filled in.
    customer: { name: string, address: string, phone: string, email: string }
}
