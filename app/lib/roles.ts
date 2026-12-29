// The key is what gets saved in users.role, so don't rename keys that are in use
export const roles = {
    super_admin: { label: 'Super admin' },
    admin: { label: 'Admin' },
    member: { label: 'Member' }
}

export type Role = keyof typeof roles

export const roleNames = Object.keys(roles) as Role[]

// Pages, sections and the sidebar
export const canManagePages = (role: Role | undefined) => role === 'admin' || role === 'super_admin'

// Editing and deleting saved entries. Everyone can create them.
export const canEditEntries = (role: Role | undefined) => role === 'admin' || role === 'super_admin'

// Users and their roles
export const canManageUsers = (role: Role | undefined) => role === 'super_admin'
