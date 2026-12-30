// The key is what gets saved in purchase_orders.status, so don't rename keys that are in use
export const orderStatuses = {
    // The only one that can still be edited
    draft: { label: 'Draft', variant: 'outline' },
    ordered: { label: 'Ordered', variant: 'secondary' },
    partial: { label: 'Partly received', variant: 'orange' },
    received: { label: 'Received', variant: 'default' },
    cancelled: { label: 'Cancelled', variant: 'destructive' }
} as const

export type OrderStatus = keyof typeof orderStatuses

export const orderStatusNames = Object.keys(orderStatuses) as OrderStatus[]

// Something can still arrive
export const openOrderStatuses: OrderStatus[] = ['ordered', 'partial']

// What a user can change the status to, and from which ones. Receiving sets the others.
export const orderStatusChanges = {
    ordered: { from: ['draft'], message: 'Order placed' },
    draft: { from: ['ordered'], message: 'Order is a draft again' },
    cancelled: { from: ['ordered', 'partial'], message: 'Order cancelled' }
} satisfies Partial<Record<OrderStatus, { from: OrderStatus[], message: string }>>

export type OrderStatusChange = keyof typeof orderStatusChanges

export type OrderLineValues = { itemId: string, quantity: string, cost: string }

export type OrderValues = { supplierId: string, orderDate: string, expectedDate: string, notes: string, lines: OrderLineValues[] }

// Amounts are counted in whole numbers, because adding up numbers like 0.1 isn't exact
function toWhole(text: string, decimals: number){
    const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim())
    if(!match || (match[2] ?? '').length > decimals) return null
    return BigInt(match[1] + (match[2] ?? '').padEnd(decimals, '0'))
}

export const toThousandths = (quantity: string) => toWhole(quantity, 3)

function formatCents(cents: bigint){
    const text = String(cents).padStart(3, '0')
    return `${text.slice(0, -2)}.${text.slice(-2)}`
}

function lineCents({ quantity, cost }: { quantity: string, cost: string }){
    const thousandths = toWhole(quantity, 3)
    const cents = toWhole(cost, 2)
    return thousandths === null || cents === null ? null : (thousandths * cents + BigInt(500)) / BigInt(1000)
}

// What a line costs, or nothing while it isn't filled in
export function lineAmount(line: { quantity: string, cost: string }){
    const cents = lineCents(line)
    return cents === null ? '' : formatCents(cents)
}

export const orderTotal = (lines: { quantity: string, cost: string }[]) => formatCents(lines.reduce((total, line) => total + (lineCents(line) ?? BigInt(0)), BigInt(0)))

// The receiving form has an input for each order line, named with this and the id of the line
export const quantityPrefix = 'quantity-'
