import { currencies, type Currency } from './company-options'

// Amounts are counted in whole numbers, because adding up numbers like 0.1 isn't exact
function toWhole(text: string, decimals: number){
    const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim())
    if(!match || (match[2] ?? '').length > decimals) return null
    return BigInt(match[1] + (match[2] ?? '').padEnd(decimals, '0'))
}

export const toThousandths = (quantity: string) => toWhole(quantity, 3)
export const toCents = (amount: string) => toWhole(amount, 2)

// Halves go up, like round() in Postgres
export const divideRounded = (amount: bigint, by: bigint) => (amount * BigInt(2) + by) / (by * BigInt(2))

export function formatCents(cents: bigint): string {
    if(cents < BigInt(0)) return `-${formatCents(-cents)}`
    const text = String(cents).padStart(3, '0')
    return `${text.slice(0, -2)}.${text.slice(-2)}`
}

// Without zeros at the end, like 12 or 2.5
export function formatThousandths(thousandths: bigint){
    const text = String(thousandths).padStart(4, '0')
    return `${text.slice(0, -3)}.${text.slice(-3)}`.replace(/\.?0+$/, '')
}

// What a quantity costs, or null while one of them isn't filled in
export function lineCents(quantity: string, price: string){
    const thousandths = toThousandths(quantity)
    const cents = toCents(price)
    return thousandths === null || cents === null ? null : divideRounded(thousandths * cents, BigInt(1000))
}

// Like 1,234.50
export function groupThousands(amount: string){
    const [whole, cents] = amount.split('.')
    return `${whole.replace(/\B(?=(\d{3})+$)/g, ',')}${cents === undefined ? '' : `.${cents}`}`
}

// Like ₱1,234.50. Takes text like 1234.50, because numbers can't hold every amount exactly.
export function formatAmount(amount: string, currency: Currency): string {
    if(amount.startsWith('-')) return `-${formatAmount(amount.slice(1), currency)}`
    const { sign } = currencies[currency]
    // Letters get a space, one that doesn't break the line
    return `${/[A-Z]$/i.test(sign) ? `${sign}\u00a0` : sign}${groupThousands(amount)}`
}
