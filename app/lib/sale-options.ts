import type { Unit } from './item-options'

// The key is what gets saved in sales.payment_method, so don't rename keys that are in use
export const paymentMethods = {
    cash: { label: 'Cash' },
    card: { label: 'Card' },
    ewallet: { label: 'E-wallet' }
}

export type PaymentMethod = keyof typeof paymentMethods

export const paymentMethodNames = Object.keys(paymentMethods) as PaymentMethod[]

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
    paymentMethod: PaymentMethod
    // Only for cash
    received: string
}

export const customerGoneMessage = 'This customer no longer exists. Pick another one, or leave it empty.'

export type CompletedSale = { id: number, total: string, received: string, change: string, paymentMethod: PaymentMethod, isEarlier: boolean }
