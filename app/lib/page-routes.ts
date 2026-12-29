import { toPageType } from './page-types'
import { canManagePages, canManageUsers, type Role } from './roles'

// Pages with a screen written in code, so fields don't apply to them
const builtInRoutes = ['/dashboard', '/dashboard/edit', '/todo', '/page', '/user', '/profile', '/signin', '/signup']

// These also own the level below them, like /page/new and the settings of a page at /page/2
export const isBuiltInRoute = (route: string) => builtInRoutes.includes(route) || /^\/(page|todo|user)\/[^/]+$/.test(route)

// Routes a new page can't have, because another screen would open instead. The main screens are left out, so they can be added to the sidebar.
export const isReservedRoute = (route: string) => isBuiltInRoute(route) && !['/dashboard', '/todo', '/page', '/user'].includes(route)

// Whether to show a link to a route. The screens check the role themselves, with verifyAdmin or verifySuperAdmin.
export function canOpenRoute(route: string, role: Role | undefined){
    // Only the screens written in code, everyone can open other pages below these routes, like /user/reports/2026
    if(!isBuiltInRoute(route)) return true
    if(/^\/user(\/|$)/.test(route)) return canManageUsers(role)
    if(/^\/page(\/|$)/.test(route)) return canManagePages(role)
    return true
}

type PageRoute = { route: string, type: string }

// Whether a page shows its entries as a list, with a screen for each one below its route
export const isListPage = (page: PageRoute) => toPageType(page.type) === 'multiple' && !isBuiltInRoute(page.route)

// Whether a dashboard section can show a page: only lists, so no single forms or screens that manage the app
export const canShowOnDashboard = (page: PageRoute) => page.route === '/todo' || isListPage(page)

// Splits the route of an entry screen, like /todo/new or /todo/5, into its list and the entry
export function parseEntryRoute(route: string){
    const lastSlash = route.lastIndexOf('/')
    const entry = route.slice(lastSlash + 1)
    if(!/^(new|[1-9]\d{0,8})$/.test(entry)) return null
    return { listRoute: route.slice(0, lastSlash), entry }
}

// Finds a page that can't exist next to this one, because one is at a route the other uses for its entries
export function findRouteConflict<T extends PageRoute>(page: PageRoute, others: T[]){
    const isEntryOf = (route: string, list: PageRoute) => isListPage(list) && parseEntryRoute(route)?.listRoute === list.route
    return others.find((other) => isEntryOf(page.route, other) || isEntryOf(other.route, page))
}

// Which part of a list to show, starting at 1 with the newest
export const parsePageNumber = (page: string | null) => page !== null && /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1
