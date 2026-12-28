'use server'

import { randomUUID } from 'node:crypto'
import * as z from 'zod'
import { and, asc, eq, inArray, ne, or, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { pagetable, sectionTable } from '@/db/schema'
import { verifyAdmin } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)
const isUnique = (ids: number[]) => new Set(ids).size === ids.length

const sectionNameSchema = z.string().trim().min(1).max(255)

const savedGroupSchema = z.object({
    sectionId: idSchema,
    name: sectionNameSchema,
    pageIds: z.array(idSchema).max(1000)
})

// A section that was added while editing
const newGroupSchema = z.object({
    newSection: sectionNameSchema,
    pageIds: z.array(idSchema).max(1000)
})

// The name stays as it was saved, to compare it
const originalOrderSchema = z.array(savedGroupSchema.extend({ name: z.string().max(255) })).max(1000)

const sidebarOrderSchema = z.array(z.union([savedGroupSchema, newGroupSchema])).max(1000)
    .refine((groups) => isUnique(groups.flatMap((group) => 'sectionId' in group ? [group.sectionId] : [])))
    .refine((groups) => isUnique(groups.flatMap((group) => group.pageIds)))

export type SidebarOrder = z.infer<typeof sidebarOrderSchema>
type OriginalOrder = z.infer<typeof originalOrderSchema>

// Also renames sections, and deletes the ones that are in original but not in order.
// original is the order the user started from, to tell whether someone else changed it since
export async function saveSidebarOrder(order: SidebarOrder, original: OriginalOrder): Promise<{ success: true } | { success: false, message: string }> {
    await verifyAdmin()

    const parsedData = sidebarOrderSchema.safeParse(order)
    const parsedOriginal = originalOrderSchema.safeParse(original)
    if(!parsedData.success || !parsedOriginal.success){
        return { success: false, message: 'Could not save the sidebar' }
    }

    const groups = parsedData.data
    const sectionIds = groups.flatMap((group) => 'sectionId' in group ? [group.sectionId] : [])
    const pageIds = groups.flatMap((group) => group.pageIds)

    const changedMessage = 'The sidebar was changed somewhere else. Cancel and try again.'
    const error = await db.transaction(async (tx) => {
        await tx.execute(sql`lock table ${sectionTable}, ${pagetable} in share row exclusive mode`)
        const savedSections = await tx.select({ id: sectionTable.id, name: sectionTable.name }).from(sectionTable).orderBy(asc(sectionTable.position), asc(sectionTable.id))
        const savedPages = await tx.select({ id: pagetable.id, sectionId: pagetable.sectionId }).from(pagetable).orderBy(asc(pagetable.position), asc(pagetable.id))
        // Sections and pages the user didn't see don't matter, they keep their place
        const knownSections = new Set(parsedOriginal.data.map((group) => group.sectionId))
        const knownPages = new Set(parsedOriginal.data.flatMap((group) => group.pageIds))
        const current = savedSections.filter((section) => knownSections.has(section.id)).map((section) => ({
            sectionId: section.id,
            name: section.name,
            pageIds: savedPages.filter((page) => page.sectionId === section.id && knownPages.has(page.id)).map((page) => page.id)
        }))
        if(JSON.stringify(current) !== JSON.stringify(parsedOriginal.data)) return changedMessage
        if(!sectionIds.every((id) => knownSections.has(id)) || !pageIds.every((id) => knownPages.has(id))) return changedMessage

        const usedNames = new Set(savedSections.filter((section) => !knownSections.has(section.id)).map((section) => section.name))
        for (const group of groups) {
            const name = 'newSection' in group ? group.newSection : group.name
            if(usedNames.has(name)) return `Section "${name}" already exists`
            usedNames.add(name)
        }

        const deletedSections = savedSections.filter((section) => knownSections.has(section.id) && !sectionIds.includes(section.id))
        for (const section of deletedSections) {
            const remaining = savedPages.filter((page) => page.sectionId === section.id && !pageIds.includes(page.id))
            if(remaining.some((page) => knownPages.has(page.id))) return `Move the pages of "${section.name}" to another section first`
            if(remaining.length > 0) return `"${section.name}" can't be deleted, because it has pages you don't have access to`
        }

        // Frees the names of deleted and renamed sections first, so another section can take them, or two can swap.
        // Deleted sections go last, once their pages have moved out.
        const savedNames = new Map(savedSections.map((section) => [section.id, section.name]))
        const renamedIds = groups.flatMap((group) => 'sectionId' in group && savedNames.get(group.sectionId) !== group.name ? [group.sectionId] : [])
        for (const id of [...deletedSections.map((section) => section.id), ...renamedIds]) {
            await tx.update(sectionTable).set({ name: randomUUID() }).where(eq(sectionTable.id, id))
        }

        // Only touch rows that changed, so the others keep their modified date
        const placedGroups: { sectionId: number, pageIds: number[] }[] = []
        for (const [index, group] of groups.entries()) {
            const position = index + 1
            if('newSection' in group){
                const [created] = await tx.insert(sectionTable).values({ name: group.newSection, position }).returning({ id: sectionTable.id })
                placedGroups.push({ sectionId: created.id, pageIds: group.pageIds })
            } else {
                await tx.update(sectionTable).set({ name: group.name, position }).where(and(eq(sectionTable.id, group.sectionId), or(ne(sectionTable.position, position), ne(sectionTable.name, group.name))))
                placedGroups.push(group)
            }
        }

        // Puts pages the user didn't see back where they were in their section, like the ones their role can't open
        const pages = placedGroups.flatMap(({ sectionId, pageIds }) => {
            const ids = [...pageIds]
            savedPages.filter((page) => page.sectionId === sectionId).forEach((page, index) => {
                if(!knownPages.has(page.id)) ids.splice(index, 0, page.id)
            })
            return ids.map((id) => ({ id, sectionId }))
        })

        for (const [index, { id, sectionId }] of pages.entries()) {
            await tx.update(pagetable).set({ position: index + 1, sectionId }).where(and(eq(pagetable.id, id), or(ne(pagetable.position, index + 1), ne(pagetable.sectionId, sectionId))))
        }
        if(deletedSections.length > 0){
            await tx.delete(sectionTable).where(inArray(sectionTable.id, deletedSections.map((section) => section.id)))
        }
        return null
    })
    if(error){
        // Also loads the latest order, so it is there after Cancel
        revalidatePath('/', 'layout')
        return { success: false, message: error }
    }

    revalidatePath('/', 'layout')
    await setToast('Sidebar saved')
    return { success: true }
}
