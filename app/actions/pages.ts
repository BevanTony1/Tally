'use server'

import * as z from 'zod'
import { eq, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { documentTable, pagetable, titleTable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'
import { pageIconNames, type PageIconName } from '@/app/lib/page-icons'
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
    inputs?: { name: string, route: string, type: string }
} | null

export async function createPage(prevState: PageFormState, formData: FormData): Promise<PageFormState> {
    await verifySession()

    const rawData = Object.fromEntries(formData)
    const inputs = { name: String(rawData.name ?? ''), route: String(rawData.route ?? ''), type: String(rawData.type ?? '') }
    const parsedData = createPageSchema.safeParse(rawData)
    if(!parsedData.success){
        return { success: false, errors: z.flattenError(parsedData.error).fieldErrors, inputs }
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
    type?: string
} | null

export async function updatePageSettings(pageId: number, prevState: PageSettingsState, formData: FormData): Promise<PageSettingsState> {
    await verifySession()

    const parsedData = updatePageSettingsSchema.safeParse({ pageId, type: formData.get('type') })
    if(!parsedData.success){
        return { message: 'Could not save the settings' }
    }

    const { type } = parsedData.data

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

        // Only touch what changed, so the rest keeps its modified date
        if(page.type !== type) await tx.update(pagetable).set({ type }).where(eq(pagetable.id, page.id))
    })
    if(error){
        return { message: error, type }
    }

    revalidatePath('/', 'layout')
    redirect('/page')
}
