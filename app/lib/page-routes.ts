import { figures, isFigureName } from './dashboard-figures'
import { toPageType } from './page-types'

// Pages with a screen written in code, so fields don't apply to them
const listRoutes = ['/todo', '/page', '/user', '/role', '/item', '/stock', '/location', '/transfer', '/count', '/supplier', '/purchase', '/receiving', '/bill', '/expense', '/customer', '/sale', '/quotation', '/invoice', '/return', '/shift', '/payment-method'] as const
// These can be in the sidebar. Each one needs an explanation in help-texts.ts.
const mainRoutes = ['/dashboard', '/knowledge-base', '/low-stock', '/report', '/pos', '/accounting', '/company', ...listRoutes] as const
const builtInRoutes: string[] = [...mainRoutes, '/dashboard/edit', '/profile', '/signin', '/signup']

export type MainRoute = typeof mainRoutes[number]

export const isMainRoute = (route: string): route is MainRoute => mainRoutes.some((mainRoute) => mainRoute === route)

// The lists also own the level below them, like /page/new and the settings of a page at /page/2
export const isBuiltInRoute = (route: string) => builtInRoutes.includes(route) || (/^\/[^/]+\/[^/]+$/.test(route) && listRoutes.some((listRoute) => listRoute === route.slice(0, route.lastIndexOf('/'))))

// Routes a new page can't have, because another screen would open instead. The main screens are left out, so they can be added to the sidebar.
export const isReservedRoute = (route: string) => isBuiltInRoute(route) && !isMainRoute(route)

// Everyone can open these, whatever their role
export const isOpenToEveryone = (route: string) => ['/dashboard', '/knowledge-base'].includes(route)

// Only for super admins. These can't be added to a role, because whoever opens them could give themselves every page.
export const isSuperAdminRoute = (route: string) => ['/user', '/role'].includes(route)

// Whether opening a page depends on the role, so it can be added to one
export const canAddToRole = (route: string) => !isOpenToEveryone(route) && !isSuperAdminRoute(route)

type PageRoute = { route: string, type: string }

// Whether a page shows its entries as a list, with a screen for each one below its route
export const isListPage = (page: PageRoute) => toPageType(page.type) === 'multiple' && !isBuiltInRoute(page.route)

// Whether a dashboard section can show a page: only lists, so no single forms or screens that manage the app. With a figure, whether that one belongs to the page.
export const canShowOnDashboard = (page: PageRoute, figure: string) => figure !== '' ? isFigureName(figure) && figures[figure].route === page.route : ['/todo', '/item', '/low-stock'].includes(page.route) || isListPage(page)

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
