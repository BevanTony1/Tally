'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { pagetable, titleTable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'
import { pageIconNames, type PageIconName } from '@/app/lib/page-icons'
import { pageTypeNames } from '@/app/lib/page-types'

const iconSchema = z.enum(pageIconNames, 'Choose an icon from the list')
const typeSchema = z.enum(pageTypeNames, 'Choose a type')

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
    const created = await db.insert(pagetable).values({ name, route, titleId, icon, type, position }).onConflictDoNothing().returning({ id: pagetable.id })
    if(created.length === 0){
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

export async function updatePageSettings(pageId: number, prevState: { message: string } | null, formData: FormData): Promise<{ message: string } | null> {
    await verifySession()

    const parsedData = updatePageSettingsSchema.safeParse({ pageId, type: formData.get('type') })
    if(!parsedData.success){
        return { message: 'Could not save the settings' }
    }

    const updated = await db.update(pagetable).set({ type: parsedData.data.type }).where(eq(pagetable.id, parsedData.data.pageId)).returning({ id: pagetable.id })
    if(updated.length === 0){
        return { message: 'Page does not exist' }
    }

    revalidatePath('/', 'layout')
    redirect('/page')
}
