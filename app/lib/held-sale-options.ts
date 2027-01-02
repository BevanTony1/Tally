import type { Unit } from './item-options'

export const maxHoldNote = 100

// What the POS sends to set a cart aside. Without prices, because the ones of the moment it is resumed count.
export type HoldRequest = {
    // Stays the same when trying again, so it is never held twice
    key: string
    locationId: number
    // Null for a walk-in
    customerId: number | null
    note: string
    lines: { itemId: number, unit: Unit, quantity: string }[]
}

export type HeldSale = {
    id: number
    locationId: number | null
    customerId: number | null
    note: string
    // The cashier, or null once that user was deleted
    heldBy: string | null
    heldAt: string
    lines: HoldRequest['lines']
}

export type HeldSaleResult = { success: true } | { success: false, message: string }

export const heldSaleGoneMessage = 'This sale was already resumed or deleted.'
