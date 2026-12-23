'use server'

import * as z from 'zod'
import { and, eq, inArray, ne, or } from 'drizzle-orm'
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

export async function saveSidebarOrder(order: SidebarOrder): Promise<{ success: true } | { success: false, message: string }> {
    await verifySession()

    const parsedData = sidebarOrderSchema.safeParse(order)
    if(!parsedData.success){
        return { success: false, message: 'Could not save the sidebar' }
    }

    const groups = parsedData.data
    const titleIds = groups.map((group) => group.titleId)
    const pages = groups.flatMap((group) => group.pageIds.map((id) => ({ id, titleId: group.titleId })))

    const saved = await db.transaction(async (tx) => {
        const titles = await tx.select({ id: titleTable.id }).from(titleTable).where(inArray(titleTable.id, titleIds))
        if(titles.length !== titleIds.length) return false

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
        return { success: false, message: 'A title no longer exists. Cancel and try again.' }
    }

    revalidatePath('/', 'layout')
    return { success: true }
}
