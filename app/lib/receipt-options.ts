import { unitWord, type Unit } from './item-options'
import type { Currency } from './company-options'
import type { CashPart } from './sale-options'
import type { TaxMode } from './tax-options'

// What a receipt can be of
export const receiptTypes = { sale: { label: 'Sale' }, return: { label: 'Return' } } as const

export type ReceiptType = keyof typeof receiptTypes

export const toReceiptType = (type: string) => (Object.keys(receiptTypes) as ReceiptType[]).find((name) => name === type)

// Everything that is on the paper, the same for a sale and a return
export type Receipt = {
    type: ReceiptType
    id: number
    // The sale that a return belongs to
    saleId: number | null
    date: string
    // The moment it was saved
    savedAt: string
    // As in Company Settings now. Empty for what isn't filled in.
    company: { name: string, logo: string | null, address: string, phone: string, email: string, taxNumber: string, text: string }
    currency: Currency
    // Null when there is only one
    location: string | null
    cashier: string | null
    customer: string | null
    lines: { id: number, name: string, unit: Unit, quantity: string, price: string, amount: string }[]
    // What was sold or came back
    total: string
    // The part of a return that was still to be paid on an invoice, so only the rest was given back. Null when there was none.
    takenOff: string | null
    taxMode: TaxMode
    taxName: string
    taxRate: string
    taxAmount: string
    // By the name of the method. A return has one, or none when nothing was given back.
    payments: { name: string, amount: string }[]
    // Only for a sale with cash
    cash: CashPart | null
}

// Like "2.5 kg". Pieces go without a unit.
export function quantityText(quantity: string, unit: Unit){
    if(unit === 'piece') return quantity
    return `${quantity} ${unitWord(unit)}`
}
