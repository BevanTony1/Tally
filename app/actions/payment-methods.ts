'use server'

import { randomUUID } from 'node:crypto'
import * as z from 'zod'
import { and, eq, ne } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { paymentMethodTable } from '@/db/schema'
import { verifyPageAccess } from '@/app/lib/dal'
import { isForeignKeyViolation, isUniqueViolation } from '@/app/lib/db-errors'
import { cashKey, cleanMethodName, maxMethodName, paymentMethodRoute } from '@/app/lib/payment-options'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const nameSchema = z.string().transform(cleanMethodName).pipe(z.string().min(1, 'Name is required').max(maxMethodName, 'Name is too long'))

export type PaymentMethodValues = { name: string, forSales: boolean, forPurchases: boolean }

export type PaymentMethodFormState = {
    message?: string
    nameError?: string
    inputs: PaymentMethodValues
} | null

// Cash stays as it is, see cashKey
const isChangeable = (methodId: number) => and(eq(paymentMethodTable.id, methodId), ne(paymentMethodTable.key, cashKey))

// Creates a method when methodId is null
export async function savePaymentMethod(methodId: number | null, prevState: PaymentMethodFormState, formData: FormData): Promise<PaymentMethodFormState> {
    const { userId } = await verifyPageAccess(paymentMethodRoute, methodId === null ? 'canCreate' : 'canEdit')

    const inputs = { name: String(formData.get('name') ?? ''), forSales: formData.get('forSales') === 'on', forPurchases: formData.get('forPurchases') === 'on' }
    const parsedId = idSchema.nullable().safeParse(methodId)
    if(!parsedId.success) return { message: 'Could not save', inputs }
    const name = nameSchema.safeParse(inputs.name)
    if(!name.success) return { nameError: name.error.issues[0].message, inputs }

    const values = { ...inputs, name: name.data }
    try {
        if(parsedId.data === null){
            await db.insert(paymentMethodTable).values({ ...values, key: randomUUID(), createdById: userId })
        } else {
            const updated = await db.update(paymentMethodTable).set(values).where(isChangeable(parsedId.data)).returning({ id: paymentMethodTable.id })
            if(updated.length === 0) return { message: 'This payment method no longer exists', inputs }
        }
    } catch (error) {
        if(!isUniqueViolation(error)) throw error
        return { nameError: 'There is already a payment method with this name', inputs }
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Payment method created' : 'Payment method saved')
    redirect(paymentMethodRoute)
}

export async function deletePaymentMethod(methodId: number): Promise<void> {
    await verifyPageAccess(paymentMethodRoute, 'canDelete')

    let isUsed = false
    try {
        const deleted = await db.delete(paymentMethodTable).where(isChangeable(idSchema.parse(methodId))).returning({ id: paymentMethodTable.id })
        if(deleted.length > 0) await setToast('Payment method deleted')
    } catch (error) {
        if(!isForeignKeyViolation(error)) throw error
        isUsed = true
    }
    revalidatePath('/', 'layout')
    if(isUsed){
        // Stays on the method, where it can be switched off
        await setToast('This payment method was used, so it can\'t be deleted. Switch it off instead.')
        return
    }
    redirect(paymentMethodRoute)
}
