'use server'

import * as z from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { itemTable } from '@/db/schema'
import { visibleItem, verifyPageAccess } from '@/app/lib/dal'
import { isUniqueViolation } from '@/app/lib/db-errors'
import { defaultUnit, unitNames, type ItemValues } from '@/app/lib/item-options'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const itemSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    // In capitals, so the same code typed differently is still the same
    sku: z.string().trim().toUpperCase().min(1, 'SKU is required').max(64, 'SKU is too long'),
    unit: z.enum(unitNames, 'Choose a unit'),
    category: z.string().trim().max(255, 'Category is too long'),
    price: z.string().trim().regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Price must be a number like 12.50').transform((price) => price || null),
    // A checkbox is only sent when it is checked
    hasStock: z.literal('on').optional().transform((hasStock) => hasStock === 'on'),
    description: z.string().trim().max(5000, 'Description is too long')
})

export type ItemFormState = {
    message?: string
    errors?: { [Key in keyof ItemValues]?: string[] }
    inputs: ItemValues
} | null

// Creates an item when itemId is null
export async function saveItem(itemId: number | null, prevState: ItemFormState, formData: FormData): Promise<ItemFormState> {
    const { userId, access } = await verifyPageAccess('/item', itemId === null ? 'canCreate' : 'canEdit')

    const inputs = {
        name: String(formData.get('name') ?? ''),
        sku: String(formData.get('sku') ?? ''),
        unit: unitNames.find((name) => name === formData.get('unit')) ?? defaultUnit,
        category: String(formData.get('category') ?? ''),
        price: String(formData.get('price') ?? ''),
        hasStock: formData.get('hasStock') === 'on',
        // Forms send line breaks as \r\n
        description: String(formData.get('description') ?? '').replaceAll('\r\n', '\n')
    }
    const parsedId = idSchema.nullable().safeParse(itemId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = itemSchema.safeParse({ ...inputs, unit: formData.get('unit') ?? undefined, hasStock: formData.get('hasStock') ?? undefined })
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    try {
        if(parsedId.data === null){
            await db.insert(itemTable).values({ ...parsedData.data, createdById: userId })
        } else {
            const updated = await db.update(itemTable).set(parsedData.data).where(visibleItem(parsedId.data, userId, access)).returning({ id: itemTable.id })
            if(updated.length === 0){
                return { message: 'This item no longer exists', inputs }
            }
        }
    } catch (error) {
        // The SKU is the only value that has to be unique
        if(isUniqueViolation(error)) return { errors: { sku: ['Another item already has this SKU'] }, inputs }
        throw error
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Item created' : 'Item saved')
    redirect('/item')
}

export async function deleteItem(itemId: number): Promise<void> {
    const { userId, access } = await verifyPageAccess('/item', 'canDelete')

    const deleted = await db.delete(itemTable).where(visibleItem(idSchema.parse(itemId), userId, access)).returning({ id: itemTable.id })
    revalidatePath('/', 'layout')
    if(deleted.length > 0) await setToast('Item deleted')
    redirect('/item')
}
