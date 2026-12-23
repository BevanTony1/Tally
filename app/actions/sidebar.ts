'use server'

import * as z from 'zod'
import { and, asc, eq, ne, or, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { pagetable, sectionTable } from '@/db/schema'
import { verifyAdmin } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)
const isUnique = (ids: number[]) => new Set(ids).size === ids.length

const sidebarOrderSchema = z.array(z.object({
    sectionId: idSchema,
    pageIds: z.array(idSchema).max(1000)
})).min(1).max(1000)
    .refine((groups) => isUnique(groups.map((group) => group.sectionId)))
    .refine((groups) => isUnique(groups.flatMap((group) => group.pageIds)))

type SidebarOrder = z.infer<typeof sidebarOrderSchema>

// original is the order the user started from, to tell whether someone else changed it since
export async function saveSidebarOrder(order: SidebarOrder, original: SidebarOrder): Promise<{ success: true } | { success: false, message: string }> {
    await verifyAdmin()

    const parsedData = sidebarOrderSchema.safeParse(order)
    const parsedOriginal = sidebarOrderSchema.safeParse(original)
    if(!parsedData.success || !parsedOriginal.success){
        return { success: false, message: 'Could not save the sidebar' }
    }

    const groups = parsedData.data
    const sectionIds = groups.map((group) => group.sectionId)
    const pages = groups.flatMap((group) => group.pageIds.map((id) => ({ id, sectionId: group.sectionId })))

    const saved = await db.transaction(async (tx) => {
        await tx.execute(sql`lock table ${sectionTable}, ${pagetable} in share row exclusive mode`)
        const savedSections = await tx.select({ id: sectionTable.id }).from(sectionTable).orderBy(asc(sectionTable.position), asc(sectionTable.id))
        const savedPages = await tx.select({ id: pagetable.id, sectionId: pagetable.sectionId }).from(pagetable).orderBy(asc(pagetable.position), asc(pagetable.id))
        // Sections and pages added since then don't matter, they keep their place
        const knownSections = new Set(parsedOriginal.data.map((group) => group.sectionId))
        const knownPages = new Set(parsedOriginal.data.flatMap((group) => group.pageIds))
        const current = savedSections.filter((section) => knownSections.has(section.id)).map((section) => ({
            sectionId: section.id,
            pageIds: savedPages.filter((page) => page.sectionId === section.id && knownPages.has(page.id)).map((page) => page.id)
        }))
        if(JSON.stringify(current) !== JSON.stringify(parsedOriginal.data)) return false
        if(!sectionIds.every((id) => knownSections.has(id)) || !pages.every((page) => knownPages.has(page.id))) return false

        // Only touch rows that moved, so the others keep their modified date
        for (const [index, id] of sectionIds.entries()) {
            await tx.update(sectionTable).set({ position: index + 1 }).where(and(eq(sectionTable.id, id), ne(sectionTable.position, index + 1)))
        }
        for (const [index, { id, sectionId }] of pages.entries()) {
            await tx.update(pagetable).set({ position: index + 1, sectionId }).where(and(eq(pagetable.id, id), or(ne(pagetable.position, index + 1), ne(pagetable.sectionId, sectionId))))
        }
        return true
    })
    if(!saved){
        // Also loads the latest order, so it is there after Cancel
        revalidatePath('/', 'layout')
        return { success: false, message: 'The sidebar was changed somewhere else. Cancel and try again.' }
    }

    revalidatePath('/', 'layout')
    await setToast('Sidebar saved')
    return { success: true }
}
