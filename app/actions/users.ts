'use server'

import * as z from 'zod'
import bcrypt from 'bcrypt'
import { asc, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { userTable } from '@/db/schema'
import { verifySuperAdmin } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'
import { newUserSchema } from '@/app/lib/new-user'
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
