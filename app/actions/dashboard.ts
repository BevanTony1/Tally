'use server'

import * as z from 'zod'
import { asc, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { dashboardSectionTable, dashboardSettingsTable, pagetable } from '@/db/schema'
import { verifyAdmin } from '@/app/lib/dal'
import { sectionKey } from '@/app/lib/dashboard-figures'
import { defaultDashboardColumns, maxDashboardColumns, maxSectionHeight, withColumns } from '@/app/lib/dashboard-grid'
import { canShowOnDashboard } from '@/app/lib/page-routes'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)
const columnsSchema = z.int().min(1).max(maxDashboardColumns)

const sectionsSchema = z.array(z.object({
    pageId: idSchema,
    // A screen from before there were figures doesn't send it
    figure: z.string().max(50).default(''),
    title: z.string().trim().max(255, 'A title is too long'),
    column: columnsSchema,
    width: columnsSchema,
    height: z.int().min(1).max(maxSectionHeight)
})).max(1000).refine((sections) => new Set(sections.map(sectionKey)).size === sections.length)

const dashboardSchema = z.object({ columns: columnsSchema, sections: sectionsSchema })

type Dashboard = z.infer<typeof dashboardSchema>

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
        const rows = await tx.select({ id: dashboardSectionTable.id, pageId: dashboardSectionTable.pageId, figure: dashboardSectionTable.figure, title: dashboardSectionTable.title, startColumn: dashboardSectionTable.startColumn, width: dashboardSectionTable.width, height: dashboardSectionTable.height, position: dashboardSectionTable.position, route: pagetable.route, type: pagetable.type })
            .from(dashboardSectionTable).innerJoin(pagetable, eq(dashboardSectionTable.pageId, pagetable.id))
            .orderBy(asc(dashboardSectionTable.position), asc(dashboardSectionTable.id))
        const [settings] = await tx.select({ columns: dashboardSettingsTable.columns }).from(dashboardSettingsTable).limit(1)
        const currentColumns = settings?.columns ?? defaultDashboardColumns
        const shownRows = rows.filter((row) => canShowOnDashboard(row, row.figure))
        const current = {
            columns: currentColumns,
            sections: withColumns(shownRows.map(({ pageId, figure, title, startColumn, width, height }) => ({ pageId, figure, title, column: startColumn, width, height })), currentColumns)
        }
        if(JSON.stringify(current) !== JSON.stringify(parsedOriginal.data)){
            return 'The dashboard was changed somewhere else. This is the latest version, so make your changes again.'
        }

        const pages = pageIds.length === 0 ? [] : await tx.select({ id: pagetable.id, route: pagetable.route, type: pagetable.type }).from(pagetable).where(inArray(pagetable.id, pageIds))
        const canShowAll = sections.every((section) => {
            const page = pages.find((page) => page.id === section.pageId)
            return page && canShowOnDashboard(page, section.figure)
        })
        if(!canShowAll){
            return 'One of the sections can\'t be shown on the dashboard'
        }

        if(columns !== current.columns){
            await tx.insert(dashboardSettingsTable).values({ columns }).onConflictDoUpdate({ target: dashboardSettingsTable.id, set: { columns, updatedAt: new Date() } })
        }
        const keys = new Set(sections.map(sectionKey))
        const removedIds = rows.filter((row) => !keys.has(sectionKey(row))).map((row) => row.id)
        if(removedIds.length > 0) await tx.delete(dashboardSectionTable).where(inArray(dashboardSectionTable.id, removedIds))
        for(const [index, { pageId, figure, title, column: startColumn, width, height }] of sections.entries()){
            const position = index + 1
            const row = rows.find((row) => row.pageId === pageId && row.figure === figure)
            if(!row){
                await tx.insert(dashboardSectionTable).values({ pageId, figure, title, startColumn, width, height, position })
            } else if(row.title !== title || row.startColumn !== startColumn || row.width !== width || row.height !== height || row.position !== position){
                // Only touch what changed, so the rest keeps its modified date
                await tx.update(dashboardSectionTable).set({ title, startColumn, width, height, position }).where(eq(dashboardSectionTable.id, row.id))
            }
        }
    })

    revalidatePath('/', 'layout')
    if(error) return { message: error }
    await setToast('Dashboard saved')
    redirect('/dashboard')
}
