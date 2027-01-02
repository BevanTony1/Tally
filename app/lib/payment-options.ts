import { toCents } from './amounts'

export const paymentMethodRoute = '/payment-method'

// The only one the app itself knows, by payment_methods.key. It goes in the drawer and gives change, so it can't be changed or deleted.
export const cashKey = 'cash'

// What the forms choose from, and what the payments have as their method
export type PaymentOption = { key: string, name: string }

// What a form for a bill or an expense starts with
export const startMethod = (methods: PaymentOption[]) => (methods.find(({ key }) => key === 'bank') ?? methods[0])?.key ?? cashKey

export const maxMethodName = 255

// Spaces don't make another name
export const cleanMethodName = (name: string) => name.trim().replace(/\s+/g, ' ')

export const methodGoneMessage = 'This payment method can\'t be used anymore. Choose another one.'

// What the customer hands over with one method. Only cash can be more than what is left to pay.
export type Payment = { method: string, amount: string }

// A payment of a sale that was saved, for on the screen
export type PaidPart = { method: string, name: string, amount: string }

export type PaymentProblem = 'number' | 'short' | 'over' | 'unused'

export const paymentProblems: Record<PaymentProblem, string> = {
    number: 'Fill in the amount received, like 500 or 500.50',
    short: 'The amount received is less than the total',
    over: 'The payments are more than the total. Only cash can be more, because that gives change.',
    unused: 'Every payment needs an amount. Leave out what isn\'t needed.'
}

type SettledPayments = { problem: null, parts: { method: string, cents: bigint }[], received: bigint } | { problem: PaymentProblem, difference: bigint }

// Divides the total over the payments. Cash pays what the others leave, and the rest of it is the change.
// The POS shows the outcome, and the server does the same again.
export function settlePayments(total: bigint, payments: Payment[]): SettledPayments {
    const given = payments.map(({ method, amount }) => ({ method, cents: toCents(amount) }))
    if(given.length === 0 || given.some(({ cents }) => cents === null)) return { problem: 'number', difference: BigInt(0) }
    const add = (cents: (bigint | null)[]) => cents.reduce<bigint>((sum, amount) => sum + amount!, BigInt(0))
    const received = add(given.map(({ cents }) => cents))
    const others = add(given.filter(({ method }) => method !== cashKey).map(({ cents }) => cents))
    if(others > total) return { problem: 'over', difference: others - total }
    if(received < total) return { problem: 'short', difference: total - received }
    const parts = given.map(({ method, cents }) => ({ method, cents: method === cashKey ? total - others : cents! }))
    // A sale that is free still has one payment, of nothing
    if(parts.length > 1 && parts.some(({ cents }) => cents === BigInt(0))) return { problem: 'unused', difference: BigInt(0) }
    return { problem: null, parts, received }
}

// The one that paid the most, the first of them when several did
export const largestPayment = <T extends { amount: string }>(payments: T[]): T | undefined => payments.reduce<T | undefined>((largest, payment) => !largest || toCents(payment.amount)! > toCents(largest.amount)! ? payment : largest, undefined)
