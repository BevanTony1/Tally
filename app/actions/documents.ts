'use server'

import * as z from 'zod'
import { and, asc, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { documentTable, pagetable } from '@/db/schema'
import { getFields, verifySession } from '@/app/lib/dal'
import { parseDocument } from '@/app/lib/parse-document'
import type { DocumentData } from '@/app/lib/field-types'

const idSchema = z.int().positive().max(2147483647)

export type DocumentFormState = {
    success: boolean
    message?: string
    errors?: Record<string, string>
    inputs?: DocumentData
} | null

async function findPage(pageId: number){
    const parsedId = idSchema.safeParse(pageId)
    if(!parsedId.success) return null
    const [page] = await db.select({ id: pagetable.id, route: pagetable.route, type: pagetable.type }).from(pagetable).where(eq(pagetable.id, parsedId.data)).limit(1)
    return page ?? null
}

// Single pages keep one document. Multiple pages create one when documentId is null.
export async function saveDocument(pageId: number, documentId: number | null, prevState: DocumentFormState, formData: FormData): Promise<DocumentFormState> {
    await verifySession()

    const page = await findPage(pageId)
    const fields = page ? await getFields(page.id) : []
    if(!page || fields.length === 0){
        return { success: false, message: 'This page has no fields to save' }
    }

    const { success, data, inputs, errors } = parseDocument(fields, formData)
    if(!success){
        return { success: false, errors, inputs }
    }

    if(page.type === 'single'){
        await db.transaction(async (tx) => {
            // Locking the page stops two first saves from creating two documents
            await tx.select({ id: pagetable.id }).from(pagetable).where(eq(pagetable.id, page.id)).for('update')
            const [existing] = await tx.select({ id: documentTable.id }).from(documentTable).where(eq(documentTable.pageId, page.id)).orderBy(asc(documentTable.id)).limit(1)
            if(existing) await tx.update(documentTable).set({ data }).where(eq(documentTable.id, existing.id))
            else await tx.insert(documentTable).values({ pageId: page.id, data })
        })
        revalidatePath('/', 'layout')
        return { success: true, message: 'Saved' }
    }

    if(documentId === null){
        await db.insert(documentTable).values({ pageId: page.id, data })
    } else {
        const parsedId = idSchema.safeParse(documentId)
        const updated = parsedId.success
            ? await db.update(documentTable).set({ data }).where(and(eq(documentTable.id, parsedId.data), eq(documentTable.pageId, page.id))).returning({ id: documentTable.id })
            : []
        if(updated.length === 0){
            return { success: false, message: 'This entry no longer exists', inputs }
        }
    }

    revalidatePath('/', 'layout')
    redirect(page.route)
}

export async function deleteDocument(pageId: number, documentId: number): Promise<void> {
    await verifySession()

    const page = await findPage(pageId)
    if(!page) return

    await db.delete(documentTable).where(and(eq(documentTable.id, idSchema.parse(documentId)), eq(documentTable.pageId, page.id)))
    revalidatePath('/', 'layout')
    redirect(page.route)
}
