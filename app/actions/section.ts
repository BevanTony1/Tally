'use server'

import * as z from 'zod'
import { sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { sectionTable } from '@/db/schema'
import { verifyAdmin } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'

const createSectionSchema = z.object({
    section: z.string().trim().min(1, 'Section is required').max(255, 'Section is too long')
})

type SectionFormState = {
    success: boolean
    errors?: { section?: string[] }
    inputs?: { section: string }
} | null

export async function createSection(prevState: SectionFormState, formData: FormData): Promise<SectionFormState> {
    await verifyAdmin()

    const rawData = Object.fromEntries(formData)
    const inputs = { section: String(rawData.section ?? '') }
    const parsedData = createSectionSchema.safeParse(rawData)
    if(!parsedData.success){
        return { success: false, errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { section } = parsedData.data
    // New sections go last in the sidebar
    const position = sql`(select coalesce(max(position), 0) + 1 from ${sectionTable})`
    const created = await db.insert(sectionTable).values({ name: section, position }).onConflictDoNothing().returning({ id: sectionTable.id })
    if(created.length === 0){
        return { success: false, errors: { section: ['Section already exists'] }, inputs }
    }

    revalidatePath('/', 'layout')
    await setToast('Section created')
    redirect('/section')
}
