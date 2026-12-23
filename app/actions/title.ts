'use server'

import * as z from 'zod'
import { sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { titleTable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'

const createTitleSchema = z.object({
    title: z.string().trim().min(1, 'Title is required').max(255, 'Title is too long')
})

type TitleFormState = {
    success: boolean
    message?: string
    errors?: { title?: string[] }
    inputs?: { title: string }
} | null

export async function CreateTitle(prevState: TitleFormState, formData: FormData): Promise<TitleFormState> {
    await verifySession()

    const rawData = Object.fromEntries(formData)
    const inputs = { title: String(rawData.title ?? '') }
    const parsedData = createTitleSchema.safeParse(rawData)
    if(!parsedData.success){
        return { success: false, errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { title } = parsedData.data
    // New titles go last in the sidebar
    const position = sql`(select coalesce(max(position), 0) + 1 from ${titleTable})`
    const created = await db.insert(titleTable).values({ name: title, position }).onConflictDoNothing().returning({ id: titleTable.id })
    if(created.length === 0){
        return { success: false, errors: { title: ['Title already exists'] }, inputs }
    }

    revalidatePath('/', 'layout')
    return { success: true, message: `Title "${title}" created` }
}
