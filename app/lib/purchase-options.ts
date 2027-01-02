import { formatCents, lineCents } from './amounts'

// The key is what gets saved in purchase_orders.status, so don't rename keys that are in use
export const orderStatuses = {
    // The only one that can still be edited
    draft: { label: 'Draft', variant: 'outline' },
    // Costs more than someone can order alone, see approval-options.ts
    waiting: { label: 'Waiting for approval', variant: 'orange' },
    ordered: { label: 'Ordered', variant: 'secondary' },
    partial: { label: 'Partly received', variant: 'orange' },
    received: { label: 'Received', variant: 'default' },
    cancelled: { label: 'Cancelled', variant: 'destructive' }
} as const

export type OrderStatus = keyof typeof orderStatuses

export const orderStatusNames = Object.keys(orderStatuses) as OrderStatus[]

// Something can still arrive
export const openOrderStatuses: OrderStatus[] = ['ordered', 'partial']

// What a user can change the status to, and from which ones. Placing, approving and rejecting have their own actions, and receiving sets the others.
export const orderStatusChanges = {
    draft: { from: ['waiting', 'ordered'], message: 'Order is a draft again' },
    cancelled: { from: ['ordered', 'partial'], message: 'Order cancelled' }
} satisfies Partial<Record<OrderStatus, { from: OrderStatus[], message: string }>>

export type OrderStatusChange = keyof typeof orderStatusChanges

// For why an order is rejected
export const maxReasonLength = 500

// The unit is empty for the one of the item
export type OrderLineValues = { itemId: string, unit: string, quantity: string, cost: string }

export type OrderValues = { supplierId: string, orderDate: string, expectedDate: string, notes: string, lines: OrderLineValues[] }

// What a line costs, or nothing while it isn't filled in
export function lineAmount({ quantity, cost }: { quantity: string, cost: string }){
    const cents = lineCents(quantity, cost)
    return cents === null ? '' : formatCents(cents)
}

export const orderTotal = (lines: { quantity: string, cost: string }[]) => formatCents(lines.reduce((total, line) => total + (lineCents(line.quantity, line.cost) ?? BigInt(0)), BigInt(0)))

// The forms for receiving and returns have an input for each line, named with this and the id of the line
export const quantityPrefix = 'quantity-'
