'use server'

import * as z from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { transferLineTable, transferTable } from '@/db/schema'
import { getItemFilter, verifyPageAccess } from '@/app/lib/dal'
import { lockLocations } from '@/app/lib/locations'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { pastDateSchema, quantitySchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'
import type { TransferValues } from '@/app/lib/transfer-options'

const idTextSchema = (message: string) => z.string().regex(/^[1-9]\d{0,8}$/, message).transform(Number)

// What the form sent, before checking what is in it
const lineInputsSchema = z.array(z.object({ itemId: z.string().max(20), quantity: z.string().max(50) })).max(500)

const transferSchema = z.object({
    fromId: idTextSchema('Choose where it comes from'),
    toId: idTextSchema('Choose where it goes'),
    date: pastDateSchema,
    note: z.string().trim().max(255, 'Note is too long'),
    lines: z.array(z.object({ itemId: idTextSchema('Choose an item'), quantity: quantitySchema })).min(1, 'Add at least one item')
        .refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length, 'The same item is in here twice')
}).refine((transfer) => transfer.fromId !== transfer.toId, { path: ['toId'], message: 'Choose another location than it comes from' })

export type TransferFormState = {
    message?: string
    errors?: { [Key in keyof TransferValues]?: string }
    inputs: TransferValues
} | null

function parseLines(text: FormDataEntryValue | null){
    try {
        return lineInputsSchema.safeParse(JSON.parse(String(text))).data
    } catch {
        return undefined
    }
}

export async function createTransfer(prevState: TransferFormState, formData: FormData): Promise<TransferFormState> {
    const { userId } = await verifyPageAccess('/transfer', 'canCreate')

    const lineInputs = parseLines(formData.get('lines'))
    const inputs = {
        fromId: String(formData.get('fromId') ?? ''),
        toId: String(formData.get('toId') ?? ''),
        date: String(formData.get('date') ?? ''),
        note: String(formData.get('note') ?? ''),
        lines: lineInputs ?? []
    }
    if(!lineInputs){
        return { message: 'Could not save', inputs }
    }
    const parsedData = transferSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors: { [Key in keyof TransferValues]?: string } = {}
        for(const { path: [field, index], message } of parsedData.error.issues){
            // Only the first problem of each input, and for lines which one it is about
            errors[field as keyof TransferValues] ??= typeof index === 'number' ? `Line ${index + 1}: ${message}` : message
        }
        return { errors, inputs }
    }

    const { fromId, toId, date, note, lines } = parsedData.data
    const itemFilter = await getItemFilter()
    try {
        await db.transaction(async (tx) => {
            await lockLocations(tx, [fromId, toId])
            const [{ id }] = await tx.insert(transferTable).values({ fromId, toId, date, note, createdById: userId }).returning({ id: transferTable.id })
            const entry = { date, reason: `Transfer #${id}`, transferId: id, createdById: userId }
            // Checks the items too, so the lines come after it
            await addStockEntries(tx, lines.flatMap(({ itemId, quantity }) => [
                { ...entry, itemId, locationId: fromId, type: 'transfer_out' as const, quantity: `-${quantity}` },
                { ...entry, itemId, locationId: toId, type: 'transfer_in' as const, quantity }
            ]), itemFilter)
            await tx.insert(transferLineTable).values(lines.map((line, position) => ({ ...line, transferId: id, position })))
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        // What is on the screen can be out of date
        revalidatePath('/', 'layout')
        return { message: error.message, inputs }
    }

    revalidatePath('/', 'layout')
    await setToast('Stock moved')
    redirect('/transfer')
}
