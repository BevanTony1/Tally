import type { PageAccess } from './page-access'

export const expenseRoute = '/expense'
export const categoriesRoute = `${expenseRoute}/categories`

export const maxCategoryName = 255

// Spaces don't make another name
export const cleanCategoryName = (name: string) => name.trim().replace(/\s+/g, ' ')

// Everyone shares the categories, so changing them is only for those who can see every expense
export const canRenameCategories = (access: PageAccess) => access.records === 'all' && access.canEdit
export const canDeleteCategories = (access: PageAccess) => access.records === 'all' && access.canDelete
export const canManageCategories = (access: PageAccess) => canRenameCategories(access) || canDeleteCategories(access)
