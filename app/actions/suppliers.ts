'use server'

import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { supplierTable } from '@/db/schema'
import { maxPaymentTerms } from '@/app/lib/bill-options'
import { verifyPageAccess } from '@/app/lib/dal'
import { isForeignKeyViolation } from '@/app/lib/db-errors'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const supplierSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    contactPerson: z.string().trim().max(255, 'Contact person is too long'),
    phone: z.string().trim().max(50, 'Phone is too long'),
    email: z.string().trim().max(255, 'Email is too long').refine((email) => email === '' || z.email().safeParse(email).success, 'Email must look like name@example.com'),
    address: z.string().trim().max(1000, 'Address is too long'),
    paymentTerms: z.string().trim().regex(/^\d{0,3}$/, 'Payment terms must be a whole number of days, like 30').transform((days) => days === '' ? null : Number(days))
        .refine((days) => days === null || days <= maxPaymentTerms, `Payment terms can be ${maxPaymentTerms} days at most`)
})

export type SupplierValues = { name: string, contactPerson: string, phone: string, email: string, address: string, paymentTerms: string }

export type SupplierFormState = {
    message?: string
    errors?: { [Key in keyof SupplierValues]?: string[] }
    inputs: SupplierValues
} | null

// Creates a supplier when supplierId is null
export async function saveSupplier(supplierId: number | null, prevState: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
    const { userId } = await verifyPageAccess('/supplier', supplierId === null ? 'canCreate' : 'canEdit')

    const inputs = {
        name: String(formData.get('name') ?? ''),
        contactPerson: String(formData.get('contactPerson') ?? ''),
        phone: String(formData.get('phone') ?? ''),
        email: String(formData.get('email') ?? ''),
        // Forms send line breaks as \r\n
        address: String(formData.get('address') ?? '').replaceAll('\r\n', '\n'),
        paymentTerms: String(formData.get('paymentTerms') ?? '')
    }
    const parsedId = idSchema.nullable().safeParse(supplierId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = supplierSchema.safeParse(inputs)
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    if(parsedId.data === null){
        await db.insert(supplierTable).values({ ...parsedData.data, createdById: userId })
    } else {
        const updated = await db.update(supplierTable).set(parsedData.data).where(eq(supplierTable.id, parsedId.data)).returning({ id: supplierTable.id })
        if(updated.length === 0){
            return { message: 'This supplier no longer exists', inputs }
        }
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Supplier created' : 'Supplier saved')
    redirect('/supplier')
}

export async function deleteSupplier(supplierId: number): Promise<void> {
    await verifyPageAccess('/supplier', 'canDelete')

    try {
        const deleted = await db.delete(supplierTable).where(eq(supplierTable.id, idSchema.parse(supplierId))).returning({ id: supplierTable.id })
        if(deleted.length > 0) await setToast('Supplier deleted')
    } catch (error) {
        if(!isForeignKeyViolation(error)) throw error
        // Stays on the supplier
        revalidatePath('/', 'layout')
        await setToast('This supplier has purchase orders, so it can\'t be deleted')
        return
    }
    revalidatePath('/', 'layout')
    redirect('/supplier')
}
