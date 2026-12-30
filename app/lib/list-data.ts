import 'server-only'
import { getDashboard, getDocuments, getFields, getItems, getOpenPages, getPageAccess, getPages, getSections, getStockEntries, getTodoOrder, getTodos, getUserData } from './dal'
import { getSectionData } from './dashboard-data'
import { isListPage } from './page-routes'

// What the list screens show. The browser gets it as JSON from app/api/lists, so there are no dates in here.

const entryLimit = 100
const stockEntryLimit = 500

export async function getDashboardList(){
    const [user, { columns, sections }, pages, managesPages] = await Promise.all([getUserData(), getDashboard(), getOpenPages(), getPageAccess('/page')])
    const openIds = new Set(pages.map((page) => page.id))
    return {
        userName: user.name,
        canEdit: managesPages !== null,
        columns,
        sections: await Promise.all(sections.filter(({ page }) => openIds.has(page.id)).map(async ({ title, width, height, page }) => ({
            title, width, height,
            page: { id: page.id, name: page.name, route: page.route },
            data: await getSectionData(page)
        })))
    }
}

export async function getTodoList(){
    const [todos, order] = await Promise.all([getTodos(), getTodoOrder()])
    return {
        todos: todos.map(({ id, subject, description, status, dueDate, priority }) => ({ id, subject, description, status, dueDate, priority })),
        order
    }
}

export async function getItemList(){
    const [items, access] = await Promise.all([getItems(), getPageAccess('/item')])
    return { items, canEdit: access?.canEdit ?? false }
}

export async function getStockList(){
    // One more than fits tells whether there are older ones
    const entries = await getStockEntries(stockEntryLimit + 1)
    return { entries: entries.slice(0, stockEntryLimit), hasOlder: entries.length > stockEntryLimit }
}

export async function getPageList(){
    const [pages, sections] = await Promise.all([getPages(), getSections()])
    return { pages, sections }
}

// Null when there is no list with fields at this path, or the user can't open it
export async function getEntryList(path: string, pageNumber: number){
    const page = (await getOpenPages()).find((page) => page.route === path)
    if(!page || !isListPage(page)) return null

    const offset = (pageNumber - 1) * entryLimit
    // One more than fits tells whether there are older ones
    const [fields, documents] = await Promise.all([getFields(page.id), getDocuments(page.id, entryLimit + 1, offset)])
    if(fields.length === 0) return null
    return {
        page: { name: page.name, route: page.route },
        fields,
        documents: documents.slice(0, entryLimit),
        pageNumber,
        offset,
        hasOlder: documents.length > entryLimit
    }
}

export type DashboardListData = Awaited<ReturnType<typeof getDashboardList>>
export type TodoListData = Awaited<ReturnType<typeof getTodoList>>
export type ItemListData = Awaited<ReturnType<typeof getItemList>>
export type StockListData = Awaited<ReturnType<typeof getStockList>>
export type PageListData = Awaited<ReturnType<typeof getPageList>>
export type EntryListData = Awaited<ReturnType<typeof getEntryList>>
