import { companyRoute } from './company-options'
import { accountingRoute } from './tax-options'

// The keys are what gets saved in role_pages.records, so don't rename keys that are in use
export const recordScopes = {
    all: { label: 'All' },
    own: { label: 'Only their own' }
}

export type RecordScope = keyof typeof recordScopes

export const recordScopeNames = Object.keys(recordScopes) as RecordScope[]

// What someone can do on a page they can open. Editing and deleting is limited to the records they can see.
export type PageAccess = { records: RecordScope, canCreate: boolean, canEdit: boolean, canDelete: boolean, canApprove: boolean }

export type PageAction = 'canCreate' | 'canEdit' | 'canDelete' | 'canApprove'

export const fullAccess: PageAccess = { records: 'all', canCreate: true, canEdit: true, canDelete: true, canApprove: true }

// What a role gets when a page is added to it: only viewing
export const viewAccess: PageAccess = { records: 'all', canCreate: false, canEdit: false, canDelete: false, canApprove: false }

// Todos are always someone's own, managing pages is all or nothing, and the POS is only for selling.
// Sales are made in the POS and can't be changed, only returned on another page, and low stock and reports only show what is there. So opening these is the only thing to choose.
const openOnlyRoutes = ['/todo', '/page', '/pos', '/sale', '/low-stock', '/report']

// Pages where saved records can't be changed, because they are history
const createOnlyRoutes = ['/stock', '/receiving', '/transfer', '/return', '/shift']

// Pages where something can wait for approval
const approvalRoutes = ['/purchase']

// Pages with settings the app reads. Without them it would act as if nothing was set, like selling without tax.
const settingRoutes = [accountingRoute, companyRoute]

export const isSettingRoute = (route: string) => settingRoutes.includes(route)

// Pages that know who created a record
const ownedRoutes = ['/item', '/shift', '/expense']

export const hasActionSettings = (route: string) => !openOnlyRoutes.includes(route)
export const hasActionSetting = (route: string, action: PageAction) => hasActionSettings(route) && (action === 'canCreate' || !createOnlyRoutes.includes(route)) && (action !== 'canDelete' || !isSettingRoute(route)) && (action !== 'canApprove' || approvalRoutes.includes(route))
export const hasRecordSetting = (route: string) => ownedRoutes.includes(route)

// Leaves out the settings a page doesn't have
export function toPageAccess(route: string, access: PageAccess): PageAccess {
    if(!hasActionSettings(route)) return viewAccess
    return {
        records: hasRecordSetting(route) ? access.records : 'all',
        canCreate: access.canCreate,
        canEdit: access.canEdit && hasActionSetting(route, 'canEdit'),
        canDelete: access.canDelete && hasActionSetting(route, 'canDelete'),
        canApprove: access.canApprove && hasActionSetting(route, 'canApprove')
    }
}
