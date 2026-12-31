import 'server-only'
import { getOpenPages, getPagesBySection } from './dal'
import { helpFlows, helpTexts, startText, type HelpCondition, type HelpText } from './help-texts'
import type { PageAccess } from './page-access'
import { isMainRoute, type MainRoute } from './page-routes'

type Link = { route: string, name: string }

// What the knowledge base shows about one page, or about the app as a whole
export type HelpArticle = {
    summary: string
    usedBy: string
    tasks: { title: string, steps: string[] }[]
    notes: string[]
    related: Link[]
}

// Everything the user can read. What is about pages they can't open, or about things they can't do, never leaves the server.
export async function getHelp(){
    const [pages, sections] = await Promise.all([getOpenPages(), getPagesBySection()])
    const openPages = new Map(pages.map((page) => [page.route, page]))

    // The same as canSeeCosts in verifyPageAccess
    const canSeeCosts = openPages.has('/purchase') || openPages.has('/report')

    const toLinks = (routes: MainRoute[]): Link[] => routes.flatMap((route) => {
        const page = openPages.get(route)
        return page ? [{ route, name: page.name }] : []
    })
    const toArticle = (text: HelpText, access?: PageAccess): HelpArticle => {
        const applies = ({ needs, needsCosts, pages = [] }: HelpCondition) => (!needs || access?.[needs]) && (!needsCosts || canSeeCosts) && pages.every((page) => {
            const [route, action] = typeof page === 'string' ? [page] : page
            const pageAccess = openPages.get(route)?.access
            return pageAccess && (!action || pageAccess[action])
        })
        return {
            summary: text.summary,
            usedBy: text.usedBy,
            tasks: text.tasks.filter(applies).map(({ title, steps }) => ({ title, steps })),
            notes: text.notes.filter(applies).map((note) => note.text),
            related: toLinks(text.related)
        }
    }

    return {
        start: toArticle(startText),
        flows: helpFlows.map(({ title, steps }) => ({
            title,
            steps: steps.flatMap(({ page, text }) => toLinks([page]).map((link) => ({ ...link, text })))
            // One step shows nothing about working together
        })).filter((flow) => flow.steps.length > 1),
        sections: sections.map(({ id, section, pages }) => ({
            id,
            name: section,
            pages: pages.map(({ route, name, icon }) => ({
                route,
                name,
                icon,
                // Pages someone made have the text that was filled in on the page itself
                article: isMainRoute(route) ? toArticle(helpTexts[route], openPages.get(route)?.access) : null,
                description: openPages.get(route)?.description ?? ''
            }))
        })).filter((section) => section.pages.length > 0)
    }
}
