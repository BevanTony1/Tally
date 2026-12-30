'use server'

import * as z from 'zod'
import { eq, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { documentTable, fieldTable, pagetable, rolePageTable, sectionTable, userTable } from '@/db/schema'
import { isSuperAdmin, verifyAdmin } from '@/app/lib/dal'
import { fullAccess, toPageAccess } from '@/app/lib/page-access'
import { setToast } from '@/app/lib/toast'
import { pageIconNames, type PageIconName } from '@/app/lib/page-icons'
import { canAddToRole, findRouteConflict, isBuiltInRoute, isReservedRoute } from '@/app/lib/page-routes'
import { pageTypeNames } from '@/app/lib/page-types'
import { accountingRoute } from '@/app/lib/tax-options'

const iconSchema = z.enum(pageIconNames, 'Choose an icon from the list')
const typeSchema = z.enum(pageTypeNames, 'Choose a type')
// Forms send line breaks as \r\n
const descriptionSchema = z.string().transform((text) => text.replaceAll('\r\n', '\n').trim()).pipe(z.string().max(2000, 'Use at most 2000 characters'))

// Holds back other changes to pages until the transaction ends, so their routes and types can be checked first
const lockPages = sql`lock table ${pagetable} in share row exclusive mode`

const createPageSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    route: z.string().trim().max(255, 'Route is too long').regex(/^(\/[\w-]+)+$/, 'Route must look like /dashboard'),
    sectionId: z.string('Section is required').regex(/^\d{1,9}$/, 'Section is required').transform(Number),
    icon: iconSchema,
    type: typeSchema,
    description: descriptionSchema.default('')
})

type PageFormState = {
    success: boolean
    message?: string
    errors?: { name?: string[], route?: string[], sectionId?: string[], icon?: string[], type?: string[], description?: string[] }
    inputs?: { name: string, route: string, type: string, description: string }
} | null

export async function createPage(prevState: PageFormState, formData: FormData): Promise<PageFormState> {
    const { userId } = await verifyAdmin()
    const canOpenEveryPage = await isSuperAdmin()

    const rawData = Object.fromEntries(formData)
    const inputs = { name: String(rawData.name ?? ''), route: String(rawData.route ?? ''), type: String(rawData.type ?? ''), description: String(rawData.description ?? '') }
    const parsedData = createPageSchema.safeParse(rawData)
    if(!parsedData.success){
        return { success: false, errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { name, route, sectionId, icon, type } = parsedData.data
    // The app explains its own pages
    const description = isBuiltInRoute(route) ? '' : parsedData.data.description
    if(isReservedRoute(route)){
        return { success: false, errors: { route: ['This route is already used by the app'] }, inputs }
    }
    const [section] = await db.select({ id: sectionTable.id }).from(sectionTable).where(eq(sectionTable.id, sectionId)).limit(1)
    if(!section){
        return { success: false, errors: { sectionId: ['Section does not exist'] }, inputs }
    }

    // New pages go last in their section
    const position = sql`(select coalesce(max(position), 0) + 1 from ${pagetable})`
    const { created, conflict } = await db.transaction(async (tx) => {
        await tx.execute(lockPages)
        const pages = await tx.select({ name: pagetable.name, route: pagetable.route, type: pagetable.type }).from(pagetable)
        const conflict = findRouteConflict({ route, type }, pages)
        if(conflict) return { conflict }

        const [page] = await tx.insert(pagetable).values({ name, route, sectionId, icon, type, description, position }).onConflictDoNothing().returning({ id: pagetable.id })
        // Something to fill in, so a list has a table and a create form and a single page has a form
        if(page) await tx.insert(fieldTable).values({ pageId: page.id, label: 'Name', type: 'text', required: true })
        // Otherwise whoever made the page couldn't open it. Other roles get it on the Roles screen.
        if(page && canAddToRole(route) && !canOpenEveryPage){
            const [user] = await tx.select({ roleId: userTable.roleId }).from(userTable).where(eq(userTable.id, userId)).limit(1)
            if(user?.roleId) await tx.insert(rolePageTable).values({ roleId: user.roleId, pageId: page.id, ...toPageAccess(route, fullAccess) })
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
    await setToast('Page created')
    redirect('/page')
}

const updatePageIconSchema = z.object({
    pageId: z.int().positive().max(2147483647),
    icon: iconSchema
})

export async function updatePageIcon(pageId: number, icon: PageIconName): Promise<{ success: true } | { success: false, message: string }> {
    await verifyAdmin()

    const parsedData = updatePageIconSchema.safeParse({ pageId, icon })
    if(!parsedData.success){
        return { success: false, message: 'Could not change the icon' }
    }

    const updated = await db.update(pagetable).set({ icon: parsedData.data.icon }).where(eq(pagetable.id, parsedData.data.pageId)).returning({ id: pagetable.id })
    if(updated.length === 0){
        return { success: false, message: 'Page does not exist' }
    }

    revalidatePath('/', 'layout')
    await setToast('Icon saved')
    return { success: true }
}

const updatePageSettingsSchema = z.object({
    pageId: z.int().positive().max(2147483647),
    type: typeSchema,
    // Missing for pages the app explains itself
    description: descriptionSchema.optional()
})

export type PageSettingsState = {
    message?: string
    type?: string
    description?: string
} | null

export async function updatePageSettings(pageId: number, prevState: PageSettingsState, formData: FormData): Promise<PageSettingsState> {
    await verifyAdmin()

    const inputs = { type: String(formData.get('type') ?? ''), description: String(formData.get('description') ?? '') }
    const parsedData = updatePageSettingsSchema.safeParse({ pageId, type: formData.get('type'), description: formData.get('description') ?? undefined })
    if(!parsedData.success){
        return { message: z.flattenError(parsedData.error).fieldErrors.description?.[0] ?? 'Could not save the settings', ...inputs }
    }

    const { type } = parsedData.data

    const error = await db.transaction(async (tx) => {
        // Locking makes two saves of the same page wait for each other, and holds back its entries
        await tx.execute(lockPages)
        const [page] = await tx.select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, type: pagetable.type, description: pagetable.description }).from(pagetable).where(eq(pagetable.id, parsedData.data.pageId)).for('update')
        if(!page) return 'Page does not exist'

        if(type === 'single' && page.type !== type){
            const documents = await tx.select({ id: documentTable.id }).from(documentTable).where(eq(documentTable.pageId, page.id)).limit(2)
            if(documents.length > 1) return 'This page has more than one entry, so it can\'t become a single form. Delete the other entries first.'
        }
        if(type === 'multiple' && page.type !== type){
            // The app reads its settings as one form
            if(page.route === accountingRoute) return `${page.name} is used by the app, so it has to stay a single form`
            const pages = await tx.select({ name: pagetable.name, route: pagetable.route, type: pagetable.type }).from(pagetable).where(ne(pagetable.id, page.id))
            const conflict = findRouteConflict({ route: page.route, type }, pages)
            if(conflict) return `This page can't become a list, because its entries would use the route of ${conflict.name} (${conflict.route})`
        }

        // Only touch what changed, so the rest keeps its modified date
        const description = isBuiltInRoute(page.route) ? page.description : parsedData.data.description ?? page.description
        if(page.type !== type || page.description !== description) await tx.update(pagetable).set({ type, description }).where(eq(pagetable.id, page.id))
    })
    if(error){
        return { message: error, ...inputs }
    }

    revalidatePath('/', 'layout')
    await setToast('Page settings saved')
    redirect('/page')
}
