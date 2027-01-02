import 'server-only'
import { and, asc, desc, eq, inArray, or } from 'drizzle-orm'
import { paymentMethodTable } from '@/db/schema'
import type { db } from '@/db/index'
import type { Transaction } from './dal'
import { cashKey, type PaymentOption } from './payment-options'

// Sales and returns, or bills and expenses
export type MethodUse = 'forSales' | 'forPurchases'

// Also has the ones in alreadyUsed, because what was saved with a method keeps it after it was switched off
const isUsable = (use: MethodUse, alreadyUsed: string[]) => or(paymentMethodTable[use], inArray(paymentMethodTable.key, alreadyUsed))

// Cash first, and then the way they were added
export const methodOrder = [desc(eq(paymentMethodTable.key, cashKey)), asc(paymentMethodTable.id)]

// What can be chosen now. Check the access to the screen that asks for it first.
export const selectPaymentOptions = (tx: Transaction | typeof db, use: MethodUse, alreadyUsed: string[] = []): Promise<PaymentOption[]> => tx.select({ key: paymentMethodTable.key, name: paymentMethodTable.name })
    .from(paymentMethodTable).where(isUsable(use, alreadyUsed)).orderBy(...methodOrder)

// The chosen methods with their names, or null when one of them can't be used. Locked, so they can't be switched off or deleted until this is saved.
export async function lockPaymentMethods(tx: Transaction, use: MethodUse, keys: string[], alreadyUsed: string[] = []): Promise<PaymentOption[] | null> {
    const methods = await tx.select({ key: paymentMethodTable.key, name: paymentMethodTable.name }).from(paymentMethodTable)
        .where(and(inArray(paymentMethodTable.key, keys), isUsable(use, alreadyUsed))).orderBy(asc(paymentMethodTable.id)).for('share')
    return keys.every((key) => methods.some((method) => method.key === key)) ? methods : null
}
