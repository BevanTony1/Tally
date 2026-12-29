'use server'

import * as z from 'zod'
import { asc, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { dashboardSectionTable, dashboardSettingsTable, pagetable } from '@/db/schema'
import { getOpenPages, verifyAdmin } from '@/app/lib/dal'
import { getSectionData } from '@/app/lib/dashboard-data'
import { defaultDashboardColumns, maxDashboardColumns, maxSectionHeight, type SectionData } from '@/app/lib/dashboard-grid'
import { canShowOnDashboard } from '@/app/lib/page-routes'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)
const columnsSchema = z.int().min(1).max(maxDashboardColumns)

const sectionsSchema = z.array(z.object({
    pageId: idSchema,
    title: z.string().trim().max(255, 'A title is too long'),
    width: columnsSchema,
    height: z.int().min(1).max(maxSectionHeight)
})).max(1000).refine((sections) => new Set(sections.map((section) => section.pageId)).size === sections.length)

const dashboardSchema = z.object({ columns: columnsSchema, sections: sectionsSchema })

type Dashboard = z.infer<typeof dashboardSchema>

// What sections would show, by page id, for sections that may not be saved yet. Pages the user can't open are left out.
export async function previewSections(pageIds: number[]): Promise<Record<number, SectionData>> {
    await verifyAdmin()

    const ids = z.array(idSchema).max(1000).parse(pageIds)
    const pages = (await getOpenPages()).filter((page) => ids.includes(page.id) && canShowOnDashboard(page))
    return Object.fromEntries(await Promise.all(pages.map(async (page) => [page.id, await getSectionData(page)] as const)))
}

// original is what the user started from, to tell whether someone else changed it since
export async function saveDashboard(dashboard: Dashboard, original: Dashboard): Promise<{ message: string }> {
    await verifyAdmin()

    const parsedData = dashboardSchema.safeParse(dashboard)
    const parsedOriginal = dashboardSchema.safeParse(original)
    if(!parsedData.success || !parsedOriginal.success){
        return { message: 'Could not save the dashboard' }
    }

    const { columns, sections } = parsedData.data
    const pageIds = sections.map((section) => section.pageId)
    const error = await db.transaction(async (tx) => {
        // Makes two saves wait for each other
        await tx.execute(sql`lock table ${dashboardSectionTable} in share row exclusive mode`)
        const rows = await tx.select({ pageId: dashboardSectionTable.pageId, title: dashboardSectionTable.title, width: dashboardSectionTable.width, height: dashboardSectionTable.height, position: dashboardSectionTable.position, route: pagetable.route, type: pagetable.type })
            .from(dashboardSectionTable).innerJoin(pagetable, eq(dashboardSectionTable.pageId, pagetable.id))
            .orderBy(asc(dashboardSectionTable.position), asc(dashboardSectionTable.id))
        const [settings] = await tx.select({ columns: dashboardSettingsTable.columns }).from(dashboardSettingsTable).limit(1)
        const current = {
            columns: settings?.columns ?? defaultDashboardColumns,
            sections: rows.filter(canShowOnDashboard).map(({ pageId, title, width, height }) => ({ pageId, title, width, height }))
        }
        if(JSON.stringify(current) !== JSON.stringify(parsedOriginal.data)){
            return 'The dashboard was changed somewhere else. This is the latest version, so make your changes again.'
        }

        const pages = pageIds.length === 0 ? [] : await tx.select({ route: pagetable.route, type: pagetable.type }).from(pagetable).where(inArray(pagetable.id, pageIds))
        if(pages.length !== pageIds.length || !pages.every(canShowOnDashboard)){
            return 'One of the pages can\'t be shown on the dashboard'
        }

        if(columns !== current.columns){
            await tx.insert(dashboardSettingsTable).values({ columns }).onConflictDoUpdate({ target: dashboardSettingsTable.id, set: { columns, updatedAt: new Date() } })
        }
        await tx.delete(dashboardSectionTable).where(pageIds.length === 0 ? undefined : notInArray(dashboardSectionTable.pageId, pageIds))
        for(const [index, { pageId, title, width, height }] of sections.entries()){
            const position = index + 1
            const row = rows.find((row) => row.pageId === pageId)
            if(!row){
                await tx.insert(dashboardSectionTable).values({ pageId, title, width, height, position })
            } else if(row.title !== title || row.width !== width || row.height !== height || row.position !== position){
                // Only touch what changed, so the rest keeps its modified date
                await tx.update(dashboardSectionTable).set({ title, width, height, position }).where(eq(dashboardSectionTable.pageId, pageId))
            }
        }
    })

    revalidatePath('/', 'layout')
    if(error) return { message: error }
    await setToast('Dashboard saved')
    redirect('/dashboard')
}
