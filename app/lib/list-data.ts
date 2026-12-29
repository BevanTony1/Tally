import 'server-only'
import { getDashboard, getDocuments, getFields, getPages, getSections, getTodoOrder, getTodos, getUserData } from './dal'
import { getSectionData } from './dashboard-data'
import { isListPage } from './page-routes'
import { canManagePages } from './roles'

// What the list screens show. The browser gets it as JSON from app/api/lists, so there are no dates in here.

const entryLimit = 100

export async function getDashboardList(){
    const [user, { columns, sections }] = await Promise.all([getUserData(), getDashboard()])
    return {
        userName: user.name,
        canEdit: canManagePages(user.role),
        columns,
        sections: await Promise.all(sections.map(async ({ title, width, height, page }) => ({
            title, width, height,
            page: { id: page.id, name: page.name, route: page.route },
            data: await getSectionData(page)
        })))
    }
}

export async function getTodoList(){
    const [todos, order] = await Promise.all([getTodos(), getTodoOrder()])
    return {
        todos: todos.map(({ id, subject, description, done, dueDate, priority }) => ({ id, subject, description, done, dueDate, priority })),
        order
    }
}

export async function getPageList(){
    const [pages, sections] = await Promise.all([getPages(), getSections()])
    return { pages, sections }
}

// Null when there is no list with fields at this path
export async function getEntryList(path: string, pageNumber: number){
    const page = (await getPages()).find((page) => page.route === path)
    if(!page || !isListPage(page)) return null

    // One more than fits tells whether there are older ones
    const [fields, documents] = await Promise.all([getFields(page.id), getDocuments(page.id, entryLimit + 1, (pageNumber - 1) * entryLimit)])
    if(fields.length === 0) return null
    return {
        page: { name: page.name, route: page.route },
        fields,
        documents: documents.slice(0, entryLimit),
        pageNumber,
        hasOlder: documents.length > entryLimit
    }
}

export type DashboardListData = Awaited<ReturnType<typeof getDashboardList>>
export type TodoListData = Awaited<ReturnType<typeof getTodoList>>
export type PageListData = Awaited<ReturnType<typeof getPageList>>
export type EntryListData = Awaited<ReturnType<typeof getEntryList>>
