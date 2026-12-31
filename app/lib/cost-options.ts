import { divideRounded, formatCents, toCents } from './amounts'
import { addTax, type Tax } from './tax-options'

// What is needed to show a margin, or null for someone who can't see costs
export type MarginTax = Pick<Tax, 'mode' | 'rate'> | null

// What is earned with one unit, and which percentage of the price that is. Without tax, because that isn't earned.
// Null while the price or the cost isn't known.
export function calculateMargin(price: string | null, cost: string | null, tax: MarginTax){
    const cents = toCents(price ?? '')
    const costCents = toCents(cost ?? '')
    if(tax === null || cents === null || costCents === null) return null
    const { taxAmount, total } = addTax(cents, tax)
    // Tax on top isn't in the price
    const net = tax.mode === 'included' ? total - taxAmount : cents
    const margin = net - costCents
    const isLoss = margin < BigInt(0)
    // In tenths of a percentage
    const tenths = net === BigInt(0) ? null : divideRounded((isLoss ? -margin : margin) * BigInt(1000), net)
    const percentage = tenths === null ? null : `${isLoss ? '-' : ''}${tenths / BigInt(10)}${tenths % BigInt(10) === BigInt(0) ? '' : `.${tenths % BigInt(10)}`}%`
    return { amount: formatCents(margin), percentage, isLoss }
}

type Margin = NonNullable<ReturnType<typeof calculateMargin>>

// Like "₱40.00 (40%)"
export const marginText = ({ amount, percentage }: Margin, showAmount: (amount: string) => string) => `${showAmount(amount)}${percentage === null ? '' : ` (${percentage})`}`
