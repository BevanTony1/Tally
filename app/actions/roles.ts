'use server'

import * as z from 'zod'
import { eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { pagetable, rolePageTable, roleTable, userTable } from '@/db/schema'
import { lockSuperAdmin, verifySuperAdmin } from '@/app/lib/dal'
import { isUniqueViolation } from '@/app/lib/db-errors'
import { recordScopeNames, toPageAccess } from '@/app/lib/page-access'
import { canAddToRole } from '@/app/lib/page-routes'
import { roleKeys, type RolePage } from '@/app/lib/roles'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const rolePagesSchema = z.array(z.object({
    pageId: idSchema,
    records: z.enum(recordScopeNames),
    canCreate: z.boolean(),
    canEdit: z.boolean(),
    canDelete: z.boolean(),
    canApprove: z.boolean()
})).max(1000).refine((pages) => new Set(pages.map((page) => page.pageId)).size === pages.length)

const nameSchema = z.string().trim().min(1, 'Name is required').max(255, 'Name is too long')

export type RoleFormState = {
    message?: string
    errors?: { name?: string }
    inputs: { name: string, pages?: RolePage[] }
} | null

function parsePages(text: FormDataEntryValue | null){
    try {
        return rolePagesSchema.safeParse(JSON.parse(String(text))).data
    } catch {
        return undefined
    }
}

// Creates a role when roleId is null
export async function saveRole(roleId: number | null, prevState: RoleFormState, formData: FormData): Promise<RoleFormState> {
    const session = await verifySuperAdmin()

    const pages = parsePages(formData.get('pages'))
    const inputs = { name: String(formData.get('name') ?? ''), pages }
    const parsedId = idSchema.nullable().safeParse(roleId)
    if(!parsedId.success || !pages){
        return { message: 'Could not save', inputs }
    }
    const parsedName = nameSchema.safeParse(inputs.name)
    if(!parsedName.success){
        return { errors: { name: parsedName.error.issues[0].message }, inputs }
    }
    const name = parsedName.data

    let result: { message?: string, isDemoted?: boolean }
    try {
        result = await db.transaction(async (tx) => {
            if(!await lockSuperAdmin(tx, session.userId)) return { isDemoted: true }

            const pageIds = pages.map((page) => page.pageId)
            // Locked, so none of them is deleted before this is saved
            const saved = pageIds.length === 0 ? [] : await tx.select({ id: pagetable.id, route: pagetable.route }).from(pagetable).where(inArray(pagetable.id, pageIds)).for('key share')
            const routes = new Map(saved.map((page) => [page.id, page.route]))
            if(pages.some(({ pageId }) => !canAddToRole(routes.get(pageId) ?? '/role'))) return { message: 'One of the pages can\'t be added to a role' }

            let id = parsedId.data
            if(id === null){
                const [created] = await tx.insert(roleTable).values({ name }).returning({ id: roleTable.id })
                id = created.id
            } else {
                const [role] = await tx.select({ key: roleTable.key }).from(roleTable).where(eq(roleTable.id, id)).for('update')
                if(!role) return { message: 'This role no longer exists' }
                if(role.key === roleKeys.superAdmin) return { message: 'The administrator role can\'t be changed' }
                await tx.update(roleTable).set({ name }).where(eq(roleTable.id, id))
                await tx.delete(rolePageTable).where(eq(rolePageTable.roleId, id))
            }
            const roleId = id
            if(pages.length > 0){
                await tx.insert(rolePageTable).values(pages.map(({ pageId, ...access }) => ({ roleId, pageId, ...toPageAccess(routes.get(pageId)!, access) })))
            }
            return {}
        })
    } catch (error) {
        // The name is the only value that has to be unique
        if(isUniqueViolation(error)) return { errors: { name: 'A role with this name already exists' }, inputs }
        throw error
    }
    if(result.isDemoted) redirect('/dashboard')
    if(result.message) return { message: result.message, inputs }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Role created' : 'Role saved')
    redirect('/role')
}

export async function deleteRole(roleId: number): Promise<void> {
    const session = await verifySuperAdmin()

    const id = idSchema.parse(roleId)
    const result = await db.transaction(async (tx) => {
        if(!await lockSuperAdmin(tx, session.userId)) return 'demoted'
        // Locked, so nobody gets this role before it is deleted
        const [role] = await tx.select({ key: roleTable.key }).from(roleTable).where(eq(roleTable.id, id)).for('update')
        if(!role) return 'deleted'
        if(role.key !== null || await tx.$count(userTable, eq(userTable.roleId, id)) > 0) return 'in use'
        await tx.delete(roleTable).where(eq(roleTable.id, id))
        return 'deleted'
    })
    if(result === 'demoted') redirect('/dashboard')

    revalidatePath('/', 'layout')
    await setToast(result === 'deleted' ? 'Role deleted' : 'This role is still in use')
    redirect(result === 'deleted' ? '/role' : `/role/${id}`)
}
