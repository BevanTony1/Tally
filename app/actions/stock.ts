'use server'

import * as z from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { getItemFilter, verifyPageAccess } from '@/app/lib/dal'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { newStockEntryTypeNames, stockEntryTypes, type NewStockEntryType } from '@/app/lib/stock-options'
import { pastDateSchema, quantitySchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const stockEntrySchema = z.object({
    type: z.enum(newStockEntryTypeNames, 'Choose a type'),
    itemId: z.string().regex(/^[1-9]\d{0,8}$/, 'Choose an item').transform(Number),
    quantity: quantitySchema,
    date: pastDateSchema,
    reason: z.string().trim().min(1, 'Reason is required').max(255, 'Reason is too long')
})

export type StockEntryValues = { type: NewStockEntryType, itemId: string, quantity: string, date: string, reason: string }

export type StockFormState = {
    message?: string
    errors?: { [Key in keyof StockEntryValues]?: string[] }
    inputs: StockEntryValues
} | null

export async function createStockEntry(prevState: StockFormState, formData: FormData): Promise<StockFormState> {
    const { userId } = await verifyPageAccess('/stock', 'canCreate')

    const inputs = {
        type: newStockEntryTypeNames.find((name) => name === formData.get('type')) ?? 'in',
        itemId: String(formData.get('itemId') ?? ''),
        quantity: String(formData.get('quantity') ?? ''),
        date: String(formData.get('date') ?? ''),
        reason: String(formData.get('reason') ?? '')
    }
    const parsedData = stockEntrySchema.safeParse({ ...inputs, type: formData.get('type') ?? undefined })
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { type, quantity, ...values } = parsedData.data
    const filter = await getItemFilter()
    try {
        await db.transaction((tx) => addStockEntries(tx, [{ ...values, type, quantity: stockEntryTypes[type].isIn ? quantity : `-${quantity}`, createdById: userId }], filter))
    } catch (error) {
        if(error instanceof StockError) return { message: error.message, inputs }
        throw error
    }

    revalidatePath('/', 'layout')
    await setToast('Stock entry added')
    redirect('/stock')
}
