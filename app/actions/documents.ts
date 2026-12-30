'use server'

import * as z from 'zod'
import { and, asc, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { documentTable, pagetable } from '@/db/schema'
import { checkAccounting } from '@/app/lib/accounting'
import { checkCompany } from '@/app/lib/company'
import { companyRoute } from '@/app/lib/company-options'
import { getOpenPages, selectFields, verifySession } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'
import { parseDocument } from '@/app/lib/parse-document'
import { hasActionSetting } from '@/app/lib/page-access'
import { accountingRoute } from '@/app/lib/tax-options'
import { deleteImages, parseImage, writeImage } from '@/app/lib/uploads'
import type { DocumentData } from '@/app/lib/field-types'

const idSchema = z.int().positive().max(2147483647)

export type DocumentFormState = {
    success: boolean
    message?: string
    errors?: Record<string, string>
    inputs?: DocumentData
} | null

const outdatedMessage = 'This page was changed somewhere else. Reload it and try again.'

// What someone can do with documents depends on the page and their role.
// Single pages keep one document. Multiple pages create one when documentId is null.
export async function saveDocument(pageId: number, documentId: number | null, prevState: DocumentFormState, formData: FormData): Promise<DocumentFormState> {
    await verifySession()

    const parsedIds = z.object({ pageId: idSchema, documentId: idSchema.nullable() }).safeParse({ pageId, documentId })
    if(!parsedIds.success){
        return { success: false, message: 'Could not save' }
    }
    const ids = parsedIds.data
    const access = (await getOpenPages()).find((page) => page.id === ids.pageId)?.access
    if(!access || !(ids.documentId === null ? access.canCreate : access.canEdit)){
        return { success: false, message: ids.documentId === null ? 'Your role can\'t add entries here' : 'Your role can\'t edit saved entries here' }
    }

    // Files can't be rolled back like the database, so the new ones are deleted when saving fails, and the old ones once it worked
    const newImages: string[] = []
    const oldImages: string[] = []

    const { result, redirectTo } = await db.transaction(async (tx): Promise<{ result: DocumentFormState, redirectTo?: string }> => {
        // Locking the page keeps its type and fields the same until this is saved, and stops two first saves of a single page
        const [page] = await tx.select({ id: pagetable.id, route: pagetable.route, type: pagetable.type }).from(pagetable).where(eq(pagetable.id, ids.pageId)).for('update')
        const fields = page ? await selectFields(tx, page.id) : []
        if(!page || fields.length === 0){
            return { result: { success: false, message: 'This page has no fields to save' } }
        }

        const { success, data, inputs, errors } = parseDocument(fields, formData)
        if(!success){
            return { result: { success: false, errors, inputs } }
        }

        const isSingle = page.type === 'single'
        if(isSingle){
            // The form may have been opened for another entry, before the page became a single form
            const [existing] = await tx.select({ id: documentTable.id }).from(documentTable).where(eq(documentTable.pageId, page.id)).orderBy(asc(documentTable.id)).limit(1)
            if((existing?.id ?? null) !== ids.documentId){
                return { result: { success: false, message: outdatedMessage, inputs } }
            }
        }
        const [saved] = ids.documentId === null ? [] : await tx.select({ data: documentTable.data }).from(documentTable).where(and(eq(documentTable.id, ids.documentId), eq(documentTable.pageId, page.id)))

        const settingErrors = page.route === accountingRoute ? checkAccounting(fields, data) : page.route === companyRoute ? await checkCompany(tx, fields, data, saved?.data) : {}
        const images: { fieldId: number, image: Buffer }[] = []
        for(const field of fields.filter((field) => field.type === 'image')){
            const value = data[field.id]
            const savedName = saved?.data[field.id] ?? null
            if(value === savedName) continue
            const image = value === null ? null : parseImage(String(value))
            // The name of another file means that the picture was replaced after this form was opened
            if(value !== null && !image) settingErrors[field.id] = `${field.label} is not a picture that can be saved. Choose it again.`
            if(image) images.push({ fieldId: field.id, image })
            if(savedName !== null) oldImages.push(String(savedName))
        }
        if(Object.keys(settingErrors).length > 0){
            return { result: { success: false, errors: settingErrors, inputs } }
        }
        for(const { fieldId, image } of images){
            try {
                const name = await writeImage(image)
                newImages.push(name)
                data[fieldId] = name
            } catch(error) {
                console.error('Could not save a picture', error)
                return { result: { success: false, message: 'The picture could not be saved. Check that the app can write to its folder for uploads.', inputs } }
            }
        }

        if(ids.documentId === null){
            await tx.insert(documentTable).values({ pageId: page.id, data })
        } else {
            // Adding to the saved data keeps the values of fields that were removed from the page
            const updated = await tx.update(documentTable).set({ data: sql`${documentTable.data} || ${JSON.stringify(data)}::jsonb` })
                .where(and(eq(documentTable.id, ids.documentId), eq(documentTable.pageId, page.id))).returning({ id: documentTable.id })
            if(updated.length === 0){
                return { result: { success: false, message: 'This entry no longer exists', inputs } }
            }
        }
        return { result: { success: true }, redirectTo: isSingle ? undefined : page.route }
    }).catch(async (error) => {
        await deleteImages(newImages)
        throw error
    })
    await deleteImages(result?.success ? oldImages : newImages)

    if(result?.success){
        revalidatePath('/', 'layout')
        // Only lists have entries, a single page is saved as a whole
        await setToast(!redirectTo ? 'Saved' : ids.documentId === null ? 'Entry created' : 'Entry saved')
    }
    if(redirectTo) redirect(redirectTo)
    return result
}

export async function deleteDocument(pageId: number, documentId: number): Promise<void> {
    await verifySession()
    const page = (await getOpenPages()).find((page) => page.id === pageId)
    // Super admins have every right, but the settings the app reads have to stay for them too
    if(!page?.access.canDelete || !hasActionSetting(page.route, 'canDelete')) redirect('/dashboard')

    await db.delete(documentTable).where(and(eq(documentTable.id, idSchema.parse(documentId)), eq(documentTable.pageId, page.id)))
    revalidatePath('/', 'layout')
    await setToast('Entry deleted')
    redirect(page.route)
}
