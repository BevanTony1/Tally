'use server'

import * as z from 'zod'
import { and, asc, eq, ne, or, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { pagetable, titleTable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'

const idSchema = z.int().positive().max(2147483647)
const isUnique = (ids: number[]) => new Set(ids).size === ids.length

const sidebarOrderSchema = z.array(z.object({
    titleId: idSchema,
    pageIds: z.array(idSchema).max(1000)
})).min(1).max(1000)
    .refine((groups) => isUnique(groups.map((group) => group.titleId)))
    .refine((groups) => isUnique(groups.flatMap((group) => group.pageIds)))

type SidebarOrder = z.infer<typeof sidebarOrderSchema>

// original is the order the user started from, to tell whether someone else changed it since
export async function saveSidebarOrder(order: SidebarOrder, original: SidebarOrder): Promise<{ success: true } | { success: false, message: string }> {
    await verifySession()

    const parsedData = sidebarOrderSchema.safeParse(order)
    const parsedOriginal = sidebarOrderSchema.safeParse(original)
    if(!parsedData.success || !parsedOriginal.success){
        return { success: false, message: 'Could not save the sidebar' }
    }

    const groups = parsedData.data
    const titleIds = groups.map((group) => group.titleId)
    const pages = groups.flatMap((group) => group.pageIds.map((id) => ({ id, titleId: group.titleId })))

    const saved = await db.transaction(async (tx) => {
        await tx.execute(sql`lock table ${titleTable}, ${pagetable} in share row exclusive mode`)
        const savedTitles = await tx.select({ id: titleTable.id }).from(titleTable).orderBy(asc(titleTable.position), asc(titleTable.id))
        const savedPages = await tx.select({ id: pagetable.id, titleId: pagetable.titleId }).from(pagetable).orderBy(asc(pagetable.position), asc(pagetable.id))
        // Titles and pages added since then don't matter, they keep their place
        const knownTitles = new Set(parsedOriginal.data.map((group) => group.titleId))
        const knownPages = new Set(parsedOriginal.data.flatMap((group) => group.pageIds))
        const current = savedTitles.filter((title) => knownTitles.has(title.id)).map((title) => ({
            titleId: title.id,
            pageIds: savedPages.filter((page) => page.titleId === title.id && knownPages.has(page.id)).map((page) => page.id)
        }))
        if(JSON.stringify(current) !== JSON.stringify(parsedOriginal.data)) return false
        if(!titleIds.every((id) => knownTitles.has(id)) || !pages.every((page) => knownPages.has(page.id))) return false

        // Only touch rows that moved, so the others keep their modified date
        for (const [index, id] of titleIds.entries()) {
            await tx.update(titleTable).set({ position: index + 1 }).where(and(eq(titleTable.id, id), ne(titleTable.position, index + 1)))
        }
        for (const [index, { id, titleId }] of pages.entries()) {
            await tx.update(pagetable).set({ position: index + 1, titleId }).where(and(eq(pagetable.id, id), or(ne(pagetable.position, index + 1), ne(pagetable.titleId, titleId))))
        }
        return true
    })
    if(!saved){
        // Also loads the latest order, so it is there after Cancel
        revalidatePath('/', 'layout')
        return { success: false, message: 'The sidebar was changed somewhere else. Cancel and try again.' }
    }

    revalidatePath('/', 'layout')
    return { success: true }
}
