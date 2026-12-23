'use server'

import * as z from 'zod'
import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { documentTable, fieldTable, pagetable, titleTable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'
import { pageIconNames, type PageIconName } from '@/app/lib/page-icons'
import { parseFields } from '@/app/lib/parse-fields'
import { findRouteConflict } from '@/app/lib/page-routes'
import { pageTypeNames } from '@/app/lib/page-types'

const iconSchema = z.enum(pageIconNames, 'Choose an icon from the list')
const typeSchema = z.enum(pageTypeNames, 'Choose a type')

// Holds back other changes to pages until the transaction ends, so their routes and types can be checked first
const lockPages = sql`lock table ${pagetable} in share row exclusive mode`

const createPageSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    route: z.string().trim().max(255, 'Route is too long').regex(/^(\/[\w-]+)+$/, 'Route must look like /dashboard'),
    titleId: z.string('Title is required').regex(/^\d{1,9}$/, 'Title is required').transform(Number),
    icon: iconSchema,
    type: typeSchema
})

type PageFormState = {
    success: boolean
    message?: string
    errors?: { name?: string[], route?: string[], titleId?: string[], icon?: string[], type?: string[] }
    fieldErrors?: Record<string, string>
    inputs?: { name: string, route: string, type: string }
} | null

export async function createPage(prevState: PageFormState, formData: FormData): Promise<PageFormState> {
    await verifySession()

    const rawData = Object.fromEntries(formData)
    const inputs = { name: String(rawData.name ?? ''), route: String(rawData.route ?? ''), type: String(rawData.type ?? '') }
    const parsedData = createPageSchema.safeParse(rawData)
    const parsedFields = parseFields(formData)
    if(!parsedFields){
        return { success: false, message: 'Could not read the fields', inputs }
    }
    if(!parsedData.success || !parsedFields.success){
        return {
            success: false,
            errors: parsedData.success ? undefined : z.flattenError(parsedData.error).fieldErrors,
            fieldErrors: parsedFields.success ? undefined : parsedFields.errors,
            inputs
        }
    }

    const { name, route, titleId, icon, type } = parsedData.data
    const [title] = await db.select({ id: titleTable.id }).from(titleTable).where(eq(titleTable.id, titleId)).limit(1)
    if(!title){
        return { success: false, errors: { titleId: ['Title does not exist'] }, inputs }
    }

    // New pages go last under their title
    const position = sql`(select coalesce(max(position), 0) + 1 from ${pagetable})`
    const { created, conflict } = await db.transaction(async (tx) => {
        await tx.execute(lockPages)
        const pages = await tx.select({ name: pagetable.name, route: pagetable.route, type: pagetable.type }).from(pagetable)
        const conflict = findRouteConflict({ route, type }, pages)
        if(conflict) return { conflict }

        const [page] = await tx.insert(pagetable).values({ name, route, titleId, icon, type, position }).onConflictDoNothing().returning({ id: pagetable.id })
        if(page && parsedFields.fields.length > 0){
            await tx.insert(fieldTable).values(parsedFields.fields.map(({ label, type, required, options }, index) => ({ pageId: page.id, label, type, required, options, position: index + 1 })))
        }
        return { created: page }
    })
    if(conflict){
        return { success: false, errors: { route: [`This route clashes with ${conflict.name} (${conflict.route}), because a list uses /new and numbers below its route for its entries`] }, inputs }
    }
    if(!created){
        return { success: false, message: 'A page with this name or route already exists', inputs }
    }

    revalidatePath('/', 'layout')
    redirect('/page')
}

const updatePageIconSchema = z.object({
    pageId: z.int().positive().max(2147483647),
    icon: iconSchema
})

export async function updatePageIcon(pageId: number, icon: PageIconName): Promise<{ success: true } | { success: false, message: string }> {
    await verifySession()

    const parsedData = updatePageIconSchema.safeParse({ pageId, icon })
    if(!parsedData.success){
        return { success: false, message: 'Could not change the icon' }
    }

    const updated = await db.update(pagetable).set({ icon: parsedData.data.icon }).where(eq(pagetable.id, parsedData.data.pageId)).returning({ id: pagetable.id })
    if(updated.length === 0){
        return { success: false, message: 'Page does not exist' }
    }

    revalidatePath('/', 'layout')
    return { success: true }
}

const updatePageSettingsSchema = z.object({
    pageId: z.int().positive().max(2147483647),
    type: typeSchema
})

type PageSettingsState = {
    message?: string
    fieldErrors?: Record<string, string>
    type?: string
} | null

// Saves a page's type and all changes to its fields at once
export async function updatePageSettings(pageId: number, prevState: PageSettingsState, formData: FormData): Promise<PageSettingsState> {
    await verifySession()

    const parsedData = updatePageSettingsSchema.safeParse({ pageId, type: formData.get('type') })
    const parsedFields = parseFields(formData)
    if(!parsedData.success || !parsedFields){
        return { message: 'Could not save the settings' }
    }

    const { type } = parsedData.data
    if(!parsedFields.success){
        return { fieldErrors: parsedFields.errors, type }
    }

    const error = await db.transaction(async (tx) => {
        // Locking makes two saves of the same page wait for each other, and holds back its entries
        await tx.execute(lockPages)
        const [page] = await tx.select({ id: pagetable.id, route: pagetable.route, type: pagetable.type }).from(pagetable).where(eq(pagetable.id, parsedData.data.pageId)).for('update')
        if(!page) return 'Page does not exist'

        if(type === 'single' && page.type !== type){
            const documents = await tx.select({ id: documentTable.id }).from(documentTable).where(eq(documentTable.pageId, page.id)).limit(2)
            if(documents.length > 1) return 'This page has more than one entry, so it can\'t become a single form. Delete the other entries first.'
        }
        if(type === 'multiple' && page.type !== type){
            const pages = await tx.select({ name: pagetable.name, route: pagetable.route, type: pagetable.type }).from(pagetable).where(ne(pagetable.id, page.id))
            const conflict = findRouteConflict({ route: page.route, type }, pages)
            if(conflict) return `This page can't become a list, because its entries would use the route of ${conflict.name} (${conflict.route})`
        }

        const savedFields = await tx.select().from(fieldTable).where(eq(fieldTable.pageId, page.id))
        const { fields, deletedIds } = parsedFields
        const submittedIds = fields.flatMap((field) => field.id ?? [])
        const labels = new Set(fields.map((field) => field.label))
        // Someone else may have deleted one of these fields, or added one with the same label
        const isOutdated = new Set(submittedIds).size !== submittedIds.length
            || submittedIds.some((id) => !savedFields.some((saved) => saved.id === id))
            || savedFields.some((saved) => labels.has(saved.label) && !submittedIds.includes(saved.id) && !deletedIds.includes(saved.id))
        if(isOutdated) return 'The fields were changed somewhere else. Reload this page and try again.'

        // Only touch what changed, so the rest keeps its modified date
        await tx.update(pagetable).set({ type }).where(and(eq(pagetable.id, page.id), ne(pagetable.type, type)))
        const idsToDelete = deletedIds.filter((id) => !submittedIds.includes(id))
        if(idsToDelete.length > 0){
            await tx.delete(fieldTable).where(and(eq(fieldTable.pageId, page.id), inArray(fieldTable.id, idsToDelete)))
        }

        const changes = fields.map((field, index) => ({ field, position: index + 1, saved: savedFields.find((saved) => saved.id === field.id) }))
        // Labels are unique per page, so free the old ones first in case two fields swap labels
        for (const { field, saved } of changes) {
            if(saved && saved.label !== field.label) await tx.update(fieldTable).set({ label: `renaming-${saved.id}-${Date.now()}` }).where(eq(fieldTable.id, saved.id))
        }
        for (const { field, position, saved } of changes) {
            const { label } = field
            if(!saved){
                await tx.insert(fieldTable).values({ pageId: page.id, label, type: field.type, required: field.required, options: field.options, position })
                continue
            }
            // A saved field keeps its type, whatever was submitted
            const required = saved.type !== 'checkbox' && field.required
            const options = saved.type === 'select' ? field.options : []
            const isSame = saved.label === label && saved.required === required && saved.position === position && JSON.stringify(saved.options) === JSON.stringify(options)
            if(!isSame) await tx.update(fieldTable).set({ label, required, options, position }).where(eq(fieldTable.id, saved.id))
        }
    })
    if(error){
        return { message: error, type }
    }

    revalidatePath('/', 'layout')
    redirect('/page')
}
