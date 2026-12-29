'use server'

import * as z from 'zod'
import bcrypt from 'bcrypt'
import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/index'
import { userTable } from '@/db/schema'
import { verifySession } from '@/app/lib/dal'
import { nameSchema, newPasswordSchema, type PasswordFormState } from '@/app/lib/new-user'
import { setSession } from '@/app/lib/session'
import { setToast } from '@/app/lib/toast'

// These only change the account of the user who is signed in

type ProfileFormState = {
    errors?: { name?: string[] }
    inputs?: { name: string }
    // When it was last saved, so the form starts over after every save
    savedAt?: number
} | null

export async function updateProfile(prevState: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
    const { userId } = await verifySession()

    const inputs = { name: String(formData.get('name') ?? '') }
    const parsedData = z.object({ name: nameSchema }).safeParse(inputs)
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs, savedAt: prevState?.savedAt }
    }

    await db.update(userTable).set(parsedData.data).where(eq(userTable.id, userId))
    revalidatePath('/', 'layout')
    await setToast('Profile saved')
    return { savedAt: Date.now() }
}

// Signs the user out everywhere else
export async function changePassword(prevState: PasswordFormState, formData: FormData): Promise<PasswordFormState> {
    const { userId } = await verifySession()

    const parsedData = newPasswordSchema.safeParse(Object.fromEntries(formData))
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors }
    }

    const [user] = await db.select({ password: userTable.password }).from(userTable).where(eq(userTable.id, userId)).limit(1)
    if(!user || !await bcrypt.compare(String(formData.get('currentPassword') ?? ''), user.password)){
        return { errors: { currentPassword: ['Current password is incorrect'] } }
    }

    const hash = await bcrypt.hash(parsedData.data.password, 10)
    // Only if it is still the password that was just checked, a super admin may have set another one meanwhile
    const [updated] = await db.update(userTable).set({ password: hash, sessionVersion: sql`${userTable.sessionVersion} + 1` })
        .where(and(eq(userTable.id, userId), eq(userTable.password, user.password))).returning({ sessionVersion: userTable.sessionVersion })
    if(!updated){
        return { message: 'Your password was changed somewhere else. Try again.' }
    }

    await setSession(userId, updated.sessionVersion)
    revalidatePath('/', 'layout')
    await setToast('Password changed')
    return null
}
