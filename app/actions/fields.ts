'use server'

import * as z from 'zod'
import { and, asc, eq, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { fieldTable, pagetable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'
import { fieldTypeNames } from '@/app/lib/field-types'

const idSchema = z.int().positive().max(2147483647)

const fieldSchema = z.object({
    label: z.string().trim().min(1, 'Label is required').max(255, 'Label is too long'),
    required: z.literal('on').optional().transform((value) => value === 'on'),
    // One choice per line
    options: z.string().default('').transform((value) => [...new Set(value.split('\n').map((option) => option.trim()).filter(Boolean))])
        .pipe(z.array(z.string().max(255, 'A choice is too long')).max(100, 'Use at most 100 choices'))
})
const typeSchema = z.enum(fieldTypeNames, 'Choose a type')

export type FieldFormState = {
    success: boolean
    message?: string
    errors?: { label?: string[], type?: string[], options?: string[] }
    inputs?: { label: string, options: string, required: boolean }
} | null

function readInputs(formData: FormData){
    return {
        label: String(formData.get('label') ?? ''),
        options: String(formData.get('options') ?? ''),
        required: formData.get('required') === 'on'
    }
}

export async function createField(pageId: number, prevState: FieldFormState, formData: FormData): Promise<FieldFormState> {
    await verifySession()

    const inputs = readInputs(formData)
    const parsedData = fieldSchema.extend({ type: typeSchema }).safeParse(Object.fromEntries(formData))
    if(!parsedData.success){
        return { success: false, errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { label, type, required, options } = parsedData.data
    if(type === 'select' && options.length === 0){
        return { success: false, errors: { options: ['Add at least one choice'] }, inputs }
    }

    const parsedId = idSchema.safeParse(pageId)
    const [page] = parsedId.success ? await db.select({ id: pagetable.id }).from(pagetable).where(eq(pagetable.id, parsedId.data)).limit(1) : []
    if(!page){
        return { success: false, message: 'Page does not exist', inputs }
    }

    const created = await db.insert(fieldTable).values({
        pageId: page.id,
        label,
        type,
        required: type !== 'checkbox' && required,
        options: type === 'select' ? options : [],
        position: sql`(select coalesce(max(position), 0) + 1 from ${fieldTable})`
    }).onConflictDoNothing().returning({ id: fieldTable.id })
    if(created.length === 0){
        return { success: false, errors: { label: ['This page already has a field with this label'] }, inputs }
    }

    revalidatePath('/', 'layout')
    return { success: true }
}

export async function updateField(fieldId: number, prevState: FieldFormState, formData: FormData): Promise<FieldFormState> {
    await verifySession()

    const inputs = readInputs(formData)
    const parsedData = fieldSchema.safeParse(Object.fromEntries(formData))
    if(!parsedData.success){
        return { success: false, errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const parsedId = idSchema.safeParse(fieldId)
    const [field] = parsedId.success ? await db.select().from(fieldTable).where(eq(fieldTable.id, parsedId.data)).limit(1) : []
    if(!field){
        return { success: false, message: 'Field does not exist', inputs }
    }

    const { label, required, options } = parsedData.data
    if(field.type === 'select' && options.length === 0){
        return { success: false, errors: { options: ['Add at least one choice'] }, inputs }
    }

    const [duplicate] = await db.select({ id: fieldTable.id }).from(fieldTable)
        .where(and(eq(fieldTable.pageId, field.pageId), eq(fieldTable.label, label), ne(fieldTable.id, field.id))).limit(1)
    if(duplicate){
        return { success: false, errors: { label: ['This page already has a field with this label'] }, inputs }
    }

    await db.update(fieldTable).set({
        label,
        required: field.type !== 'checkbox' && required,
        options: field.type === 'select' ? options : []
    }).where(eq(fieldTable.id, field.id))

    revalidatePath('/', 'layout')
    return { success: true }
}

export async function deleteField(fieldId: number): Promise<void> {
    await verifySession()

    await db.delete(fieldTable).where(eq(fieldTable.id, idSchema.parse(fieldId)))
    revalidatePath('/', 'layout')
}

export async function moveField(fieldId: number, direction: 'up' | 'down'): Promise<void> {
    await verifySession()

    const id = idSchema.parse(fieldId)
    const step = z.enum(['up', 'down']).parse(direction) === 'up' ? -1 : 1

    await db.transaction(async (tx) => {
        const [field] = await tx.select({ pageId: fieldTable.pageId }).from(fieldTable).where(eq(fieldTable.id, id)).limit(1)
        if(!field) return

        const fields = await tx.select({ id: fieldTable.id, position: fieldTable.position }).from(fieldTable)
            .where(eq(fieldTable.pageId, field.pageId)).orderBy(asc(fieldTable.position), asc(fieldTable.id)).for('update')
        const index = fields.findIndex((field) => field.id === id)
        const current = fields[index]
        const neighbour = fields[index + step]
        if(!current || !neighbour) return

        await tx.update(fieldTable).set({ position: neighbour.position }).where(eq(fieldTable.id, current.id))
        await tx.update(fieldTable).set({ position: current.position }).where(eq(fieldTable.id, neighbour.id))
    })
    revalidatePath('/', 'layout')
}
