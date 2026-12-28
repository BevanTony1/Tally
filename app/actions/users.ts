'use server'

import * as z from 'zod'
import bcrypt from 'bcrypt'
import { and, asc, DrizzleQueryError, eq, ne, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { userTable } from '@/db/schema'
import { verifySuperAdmin } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'
import { emailSchema, nameSchema, newPasswordSchema, newUserSchema, type PasswordFormState } from '@/app/lib/new-user'
import { roleNames, type Role } from '@/app/lib/roles'

const createUserSchema = newUserSchema.extend({ role: z.enum(roleNames, 'Choose a role') })

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Checks the role again inside a transaction. Locking the super admins makes changes to them wait for each other,
// so someone who was just demoted can't finish a change, and two super admins can't demote each other.
async function lockSuperAdmin(tx: Transaction, userId: number){
    const superAdmins = await tx.select({ id: userTable.id }).from(userTable).where(eq(userTable.role, 'super_admin')).orderBy(asc(userTable.id)).for('update')
    return superAdmins.some((user) => user.id === userId)
}

type UserFormState = {
    errors: { name?: string[], email?: string[], password?: string[], role?: string[] }
    inputs: { name: string, email: string }
} | null

export async function createUser(prevState: UserFormState, formData: FormData): Promise<UserFormState> {
    const session = await verifySuperAdmin()

    // The password is left out, so it isn't sent back
    const inputs = { name: String(formData.get('name') ?? ''), email: String(formData.get('email') ?? '') }
    const parsedData = createUserSchema.safeParse(Object.fromEntries(formData))
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    const { password, ...user } = parsedData.data
    const hash = await bcrypt.hash(password, 10)
    const created = await db.transaction(async (tx) => {
        if(!await lockSuperAdmin(tx, session.userId)) return null
        return tx.insert(userTable).values({ ...user, password: hash }).onConflictDoNothing({ target: userTable.email }).returning({ id: userTable.id })
    })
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
    role: z.enum(roleNames)
})

export async function updateUserRole(userId: number, role: Role): Promise<{ success: true } | { success: false, message: string }> {
    const session = await verifySuperAdmin()

    const parsedData = updateUserRoleSchema.safeParse({ userId, role })
    if(!parsedData.success){
        return { success: false, message: 'Could not change the role' }
    }
    // So there is always a super admin left
    if(parsedData.data.userId === session.userId){
        return { success: false, message: 'You can\'t change your own role' }
    }

    const updated = await db.transaction(async (tx) => {
        if(!await lockSuperAdmin(tx, session.userId)) return null
        return tx.update(userTable).set({ role: parsedData.data.role }).where(eq(userTable.id, parsedData.data.userId)).returning({ id: userTable.id })
    })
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

const isUniqueViolation = (error: unknown) => error instanceof DrizzleQueryError && (error.cause as { code?: string } | undefined)?.code === '23505'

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
