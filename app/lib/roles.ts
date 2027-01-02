import type { RecordScope } from './page-access'

// Roles are made on the Roles screen, so code only knows the two that have a key.
// The keys are what gets saved in roles.key, so don't rename them.
export const roleKeys = {
    // Can open and do everything, and can't be changed or deleted. People see it as Administrator, the code says super admin.
    superAdmin: 'super_admin',
    // What people get when they sign up, so it can be changed but not deleted
    signUp: 'member'
} as const

export type RoleKey = typeof roleKeys[keyof typeof roleKeys]

// A page that was added to a role, with what the role can do there
export type RolePage = { pageId: number, records: RecordScope, canCreate: boolean, canEdit: boolean, canDelete: boolean, canApprove: boolean }
