'use server'

import * as z from 'zod'
import bcrypt from 'bcrypt'
import { and, eq, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { userTable } from '@/db/schema'
import { lockSuperAdmin, verifySuperAdmin } from '@/app/lib/dal'
import { isForeignKeyViolation, isUniqueViolation } from '@/app/lib/db-errors'
import { setToast } from '@/app/lib/toast'
import { emailSchema, nameSchema, newPasswordSchema, newUserSchema, type PasswordFormState } from '@/app/lib/new-user'

const createUserSchema = newUserSchema.extend({ roleId: z.string('Choose a role').regex(/^[1-9]\d{0,8}$/, 'Choose a role').transform(Number) })

type UserFormState = {
    errors: { name?: string[], email?: string[], password?: string[], roleId?: string[] }
    inputs: { name: string, email: string, roleId: string }
} | null

export async function createUser(prevState: UserFormState, formData: FormData): Promise<UserFormState> {
    const session = await verifySuperAdmin()

    // The password is left out, so it isn't sent back
    const inputs = { name: String(formData.get('name') ?? ''), email: String(formData.get('email') ?? ''), roleId: String(formData.get('roleId') ?? '') }
    const parsedData = createUserSchema.safeParse(Object.fromEntries(formData))
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { password, ...user } = parsedData.data
    const hash = await bcrypt.hash(password, 10)
    let created
    try {
        created = await db.transaction(async (tx) => {
            if(!await lockSuperAdmin(tx, session.userId)) return null
            return tx.insert(userTable).values({ ...user, password: hash }).onConflictDoNothing({ target: userTable.email }).returning({ id: userTable.id })
        })
    } catch (error) {
        if(isForeignKeyViolation(error)) return { errors: { roleId: ['This role no longer exists'] }, inputs }
        throw error
    }
    if(!created) redirect('/dashboard')
    if(created.length === 0){
        return { errors: { email: ['Email is already in use'] }, inputs }
    }

    revalidatePath('/', 'layout')
    await setToast('User created')
    redirect('/user')
}

const updateUserRoleSchema = z.object({
    userId: z.int().positive().max(2147483647),
    roleId: z.int().positive().max(2147483647)
})

export async function updateUserRole(userId: number, roleId: number): Promise<{ success: true } | { success: false, message: string }> {
    const session = await verifySuperAdmin()

    const parsedData = updateUserRoleSchema.safeParse({ userId, roleId })
    if(!parsedData.success){
        return { success: false, message: 'Could not change the role' }
    }
    // So there is always a super admin left
    if(parsedData.data.userId === session.userId){
        return { success: false, message: 'You can\'t change your own role' }
    }

    let updated
    try {
        updated = await db.transaction(async (tx) => {
            if(!await lockSuperAdmin(tx, session.userId)) return null
            return tx.update(userTable).set({ roleId: parsedData.data.roleId }).where(eq(userTable.id, parsedData.data.userId)).returning({ id: userTable.id })
        })
    } catch (error) {
        if(isForeignKeyViolation(error)) return { success: false, message: 'This role no longer exists' }
        throw error
    }
    if(!updated){
        return { success: false, message: 'You can no longer change roles' }
    }
    if(updated.length === 0){
        return { success: false, message: 'User does not exist' }
    }

    revalidatePath('/', 'layout')
    await setToast('Role saved')
    return { success: true }
}

const idSchema = z.int().positive().max(2147483647)
const updateUserSchema = z.object({ name: nameSchema, email: emailSchema })

export type UserEditFormState = {
    message?: string
    errors?: { name?: string[], email?: string[] }
    inputs: { name: string, email: string }
} | null

export async function updateUser(userId: number, prevState: UserEditFormState, formData: FormData): Promise<UserEditFormState> {
    const session = await verifySuperAdmin()

    const inputs = { name: String(formData.get('name') ?? ''), email: String(formData.get('email') ?? '') }
    const parsedId = idSchema.safeParse(userId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = updateUserSchema.safeParse(inputs)
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const emailInUse = { errors: { email: ['Email is already in use'] }, inputs }
    let updated
    try {
        updated = await db.transaction(async (tx) => {
            if(!await lockSuperAdmin(tx, session.userId)) return null
            return tx.update(userTable).set(parsedData.data).where(eq(userTable.id, parsedId.data)).returning({ id: userTable.id })
        })
    } catch (error) {
        // The email is the only value that has to be unique
        if(isUniqueViolation(error)) return emailInUse
        throw error
    }
    if(!updated) redirect('/dashboard')
    if(updated.length === 0){
        return { message: 'This user no longer exists', inputs }
    }

    revalidatePath('/', 'layout')
    await setToast('User saved')
    redirect('/user')
}

// For someone who forgot their password. Signs them out everywhere.
export async function setUserPassword(userId: number, prevState: PasswordFormState, formData: FormData): Promise<PasswordFormState> {
    const session = await verifySuperAdmin()

    const parsedId = idSchema.safeParse(userId)
    if(!parsedId.success){
        return { message: 'Could not set the password' }
    }
    // Their own needs the current password, on the profile screen
    if(parsedId.data === session.userId){
        return { message: 'Change your own password on your profile' }
    }
    const parsedData = newPasswordSchema.safeParse(Object.fromEntries(formData))
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors }
    }

    const hash = await bcrypt.hash(parsedData.data.password, 10)
    const updated = await db.transaction(async (tx) => {
        if(!await lockSuperAdmin(tx, session.userId)) return null
        return tx.update(userTable).set({ password: hash, sessionVersion: sql`${userTable.sessionVersion} + 1` })
            .where(eq(userTable.id, parsedId.data)).returning({ id: userTable.id })
    })
    if(!updated) redirect('/dashboard')
    if(updated.length === 0){
        return { message: 'This user no longer exists' }
    }

    revalidatePath('/', 'layout')
    await setToast('Password set')
    return null
}

// Their todos are deleted too
export async function deleteUser(userId: number): Promise<void> {
    const session = await verifySuperAdmin()

    const deleted = await db.transaction(async (tx) => {
        if(!await lockSuperAdmin(tx, session.userId)) return null
        // Never their own account, so there is always a super admin left
        return tx.delete(userTable).where(and(eq(userTable.id, idSchema.parse(userId)), ne(userTable.id, session.userId))).returning({ id: userTable.id })
    })
    if(!deleted) redirect('/dashboard')

    revalidatePath('/', 'layout')
    if(deleted.length > 0) await setToast('User deleted')
    redirect('/user')
}
