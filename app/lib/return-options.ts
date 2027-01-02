import { formatCents, formatThousandths, lineCents, toCents, toThousandths } from './amounts'
import type { Unit } from './item-options'
import { cashKey, type PaymentOption } from './payment-options'
import { addTax, type Tax } from './tax-options'

export const returnRoute = '/return'

// How much of a sale came back. Without a label there is nothing to show.
export const returnStates = {
    none: null,
    partial: { label: 'Partly returned', variant: 'orange' },
    full: { label: 'Returned', variant: 'secondary' }
} as const

export type ReturnState = keyof typeof returnStates

// How the customer gets the money, after "Give back ₱50.00"
export const refundWords = ({ key, name }: PaymentOption) => key === cashKey ? 'in cash' : `by ${name}`

// How a saved return was paid back. Nothing was when all of it was still to be paid on an invoice.
export const refundedByText = ({ refundedBy, refunded, total }: { refundedBy: string, refunded: string, total: string }) => toCents(refunded) === BigInt(0) && toCents(total) !== BigInt(0) ? 'Taken off the invoice' : refundedBy

// A line of a sale, with what came back before
export type ReturnableLine = { id: number, itemId: number, name: string, unit: Unit, price: string, quantity: string, returned: string, remaining: string, canRestock: boolean }

// The return form has a checkbox for each line, named with this and the id of the line
export const restockPrefix = 'restock-'

// What the customer gets back, at the prices and the tax of the sale. now is what comes back this time, by the id of the line.
// It goes by everything that came back so far, without what was refunded before. Rounding each return by itself could add up
// to a cent more or less than what was paid.
export function calculateRefund(tax: Pick<Tax, 'mode' | 'rate'>, lines: Pick<ReturnableLine, 'id' | 'price' | 'returned'>[], now: Record<string, string>){
    const amounts = lines.map(({ id, price, returned }) => {
        const earlier = toThousandths(returned)!
        const before = lineCents(returned, price)!
        // Counts as nothing while it isn't a number
        const after = lineCents(formatThousandths(earlier + (toThousandths(now[id] ?? '') ?? BigInt(0))), price)!
        return { id, before, after }
    })
    const add = (key: 'before' | 'after') => addTax(amounts.reduce((sum, line) => sum + line[key], BigInt(0)), tax)
    const [before, after] = [add('before'), add('after')]
    return {
        total: formatCents(after.total - before.total),
        taxAmount: formatCents(after.taxAmount - before.taxAmount),
        // Without tax that is added on top
        lineAmounts: Object.fromEntries(amounts.map((line) => [line.id, formatCents(line.after - line.before)])) as Record<string, string>
    }
}
