'use server'

import * as z from 'zod'
import { asc, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { locationTable } from '@/db/schema'
import { verifyPageAccess } from '@/app/lib/dal'
import { isForeignKeyViolation, isUniqueViolation } from '@/app/lib/db-errors'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const locationSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    address: z.string().trim().max(1000, 'Address is too long')
})

export type LocationValues = { name: string, address: string }

export type LocationFormState = {
    message?: string
    errors?: { [Key in keyof LocationValues]?: string[] }
    inputs: LocationValues
} | null

// Creates a location when locationId is null
export async function saveLocation(locationId: number | null, prevState: LocationFormState, formData: FormData): Promise<LocationFormState> {
    const { userId } = await verifyPageAccess('/location', locationId === null ? 'canCreate' : 'canEdit')

    const inputs = {
        name: String(formData.get('name') ?? ''),
        // Forms send line breaks as \r\n
        address: String(formData.get('address') ?? '').replaceAll('\r\n', '\n')
    }
    const parsedId = idSchema.nullable().safeParse(locationId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = locationSchema.safeParse(inputs)
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    try {
        if(parsedId.data === null){
            await db.insert(locationTable).values({ ...parsedData.data, createdById: userId })
        } else {
            const updated = await db.update(locationTable).set(parsedData.data).where(eq(locationTable.id, parsedId.data)).returning({ id: locationTable.id })
            if(updated.length === 0){
                return { message: 'This location no longer exists', inputs }
            }
        }
    } catch (error) {
        if(!isUniqueViolation(error)) throw error
        return { errors: { name: ['There is already a location with this name'] }, inputs }
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Location created' : 'Location saved')
    redirect('/location')
}

export async function deleteLocation(locationId: number): Promise<void> {
    await verifyPageAccess('/location', 'canDelete')

    const id = idSchema.parse(locationId)
    let problem: string | undefined
    try {
        const isDeleted = await db.transaction(async (tx) => {
            // All of them are locked, so two people can't delete the last two at once
            const locations = await tx.select({ id: locationTable.id }).from(locationTable).orderBy(asc(locationTable.id)).for('update')
            if(!locations.some((location) => location.id === id)) return false
            if(locations.length === 1){
                problem = 'This is the only location, so it can\'t be deleted'
                return false
            }
            await tx.delete(locationTable).where(eq(locationTable.id, id))
            return true
        })
        if(isDeleted) await setToast('Location deleted')
    } catch (error) {
        if(!isForeignKeyViolation(error)) throw error
        problem = 'This location was used or has a held sale, so it can\'t be deleted'
    }
    revalidatePath('/', 'layout')
    if(problem){
        // Stays on the location
        await setToast(problem)
        return
    }
    redirect('/location')
}
