import { formatCents, toCents } from './amounts'
import type { Unit } from './item-options'
import { cashKey, type PaidPart, type Payment } from './payment-options'

// What the POS sends. The sizes, prices, tax and total are what the cashier saw, to check that they still apply.
export type Checkout = {
    key: string
    // Who made it, because someone else can sign in from another tab before it is sent
    cashierId: number
    // Where the stock is taken from
    locationId: number | null
    // The open shift the cashier saw, or null without one. Not there in a checkout that was kept from before there were shifts.
    shiftId?: number | null
    // Null for a walk-in
    customerId: number | null
    date: string
    // The unit and its size aren't there in a checkout that was kept from before an item could have several
    lines: { itemId: number, unit?: Unit, size?: string, quantity: string, price: string }[]
    total: string
    taxAmount: string
    // What the customer hands over, so cash can be more than what is left to pay
    payments: Payment[]
}

export const customerGoneMessage = 'This customer no longer exists. Pick another one, or leave it empty.'

export type CompletedSale = { id: number, total: string, payments: PaidPart[], cash: CashPart | null, isEarlier: boolean }

// The cash that was handed over, and what was given back of it
export type CashPart = { received: string, change: string }

// Null when nothing was paid in cash. received is of the whole sale, with the other payments.
export function toCashPart({ total, received }: { total: string, received: string }, payments: Pick<PaidPart, 'method' | 'amount'>[]): CashPart | null {
    const cash = payments.find((payment) => payment.method === cashKey)
    if(!cash) return null
    const change = toCents(received)! - toCents(total)!
    return { received: formatCents(toCents(cash.amount)! + change), change: formatCents(change) }
}
