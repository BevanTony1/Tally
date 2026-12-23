import { toPageType } from './page-types'

// Pages with a screen written in code, so fields don't apply to them
const builtInRoutes = ['/dashboard', '/page', '/title', '/signin', '/signup']

// /page also owns the level below it: /page/new and the settings of a page, like /page/2
export const isBuiltInRoute = (route: string) => builtInRoutes.includes(route) || /^\/page\/[^/]+$/.test(route)

type PageRoute = { route: string, type: string }

// Whether a page shows its entries as a list, with a screen for each one below its route
export const isListPage = (page: PageRoute) => toPageType(page.type) === 'multiple' && !isBuiltInRoute(page.route)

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
