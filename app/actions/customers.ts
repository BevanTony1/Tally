'use server'

import * as z from 'zod'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { customerTable } from '@/db/schema'
import { getPageAccess, verifyPageAccess } from '@/app/lib/dal'
import { isForeignKeyViolation } from '@/app/lib/db-errors'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const customerSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    phone: z.string().trim().max(50, 'Phone is too long'),
    email: z.string().trim().max(255, 'Email is too long').refine((email) => email === '' || z.email().safeParse(email).success, 'Email must look like name@example.com'),
    address: z.string().trim().max(1000, 'Address is too long')
})

export type CustomerValues = { name: string, phone: string, email: string, address: string }

export type CustomerFormState = {
    message?: string
    errors?: { [Key in keyof CustomerValues]?: string[] }
    inputs: CustomerValues
} | null

// Creates a customer when customerId is null
export async function saveCustomer(customerId: number | null, prevState: CustomerFormState, formData: FormData): Promise<CustomerFormState> {
    const { userId } = await verifyPageAccess('/customer', customerId === null ? 'canCreate' : 'canEdit')

    const inputs = {
        name: String(formData.get('name') ?? ''),
        phone: String(formData.get('phone') ?? ''),
        email: String(formData.get('email') ?? ''),
        // Forms send line breaks as \r\n
        address: String(formData.get('address') ?? '').replaceAll('\r\n', '\n')
    }
    const parsedId = idSchema.nullable().safeParse(customerId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = customerSchema.safeParse(inputs)
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    if(parsedId.data === null){
        await db.insert(customerTable).values({ ...parsedData.data, createdById: userId })
    } else {
        const updated = await db.update(customerTable).set(parsedData.data).where(eq(customerTable.id, parsedId.data)).returning({ id: customerTable.id })
        if(updated.length === 0){
            return { message: 'This customer no longer exists', inputs }
        }
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Customer created' : 'Customer saved')
    redirect('/customer')
}

export async function deleteCustomer(customerId: number): Promise<void> {
    await verifyPageAccess('/customer', 'canDelete')

    try {
        const deleted = await db.delete(customerTable).where(eq(customerTable.id, idSchema.parse(customerId))).returning({ id: customerTable.id })
        if(deleted.length > 0) await setToast('Customer deleted')
    } catch (error) {
        if(!isForeignKeyViolation(error)) throw error
        // Stays on the customer
        revalidatePath('/', 'layout')
        await setToast('This customer has sales, a quotation or a held sale, so they can\'t be deleted')
        return
    }
    revalidatePath('/', 'layout')
    redirect('/customer')
}

export type AddCustomerResult = { success: true, customer: { id: number, name: string, phone: string } } | { success: false, message: string }

// Only what a cashier fills in at the counter. The rest can be added on the Customers page.
export async function addPosCustomer(values: { name: string, phone: string }): Promise<AddCustomerResult> {
    const { userId } = await verifyPageAccess('/pos')
    // Not verifyPageAccess, because that leaves the POS and its cart
    const access = await getPageAccess('/customer')
    if(!access?.canCreate) return { success: false, message: 'Your role can\'t add customers' }

    const parsedData = customerSchema.pick({ name: true, phone: true }).safeParse(values)
    if(!parsedData.success) return { success: false, message: parsedData.error.issues[0].message }

    const [customer] = await db.insert(customerTable).values({ ...parsedData.data, createdById: userId }).returning({ id: customerTable.id, name: customerTable.name, phone: customerTable.phone })
    revalidatePath('/', 'layout')
    return { success: true, customer }
}
