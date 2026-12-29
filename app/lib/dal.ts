import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import { cookies } from "next/headers"
import { cache } from 'react'
import { decrypt } from "./session"
import { redirect } from 'next/navigation'
import { dashboardSectionTable, dashboardSettingsTable, documentTable, fieldTable, pagetable, sectionTable, todoTable, userTable } from '@/db/schema'
import { db } from '@/db/index'
import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm'
import { defaultDashboardColumns } from './dashboard-grid'
import { canOpenRoute, canShowOnDashboard } from './page-routes'
import { canManagePages, canManageUsers } from './roles'
import { priorities, priorityNames, type TodoOrder } from './todo-options'

// The signed cookie, and the user it belongs to. The user is null once they were deleted or their password changed.
const loadSession = cache(async() => {
    const session = await decrypt((await cookies()).get('session')?.value)
    if(!session?.user) return null

    const [user] = await db.select({ id: userTable.id, name: userTable.name, email: userTable.email, role: userTable.role, todoOrder: userTable.todoOrder, sessionVersion: userTable.sessionVersion })
        .from(userTable).where(eq(userTable.id, session.user as number))
    // Sessions from before there were versions count as the first one
    return { user: user && user.sessionVersion === (session.version ?? 0) ? user : null }
})

type Session = Awaited<ReturnType<typeof loadSession>>

const sessionStore = new AsyncLocalStorage<Session>()

export const readSession = async(): Promise<Session> => sessionStore.getStore() ?? loadSession()

// Runs load with a session that was read already. React's cache only works while rendering, so without this
// every function below would look the user up again in a route handler.
export const withSession = <T>(session: Session, load: () => Promise<T>) => sessionStore.run(session, load)

const verifyUser = cache(async() => {
    const session = await readSession()
    if(!session) redirect('/signin')
    // The proxy only checks the signature, so it would send this cookie from /signin back to here. This removes it first.
    if(!session.user) redirect('/api/session/expired')
    return session.user
})

export const verifySession = cache(async() => {
    const user = await verifyUser()
    return { isAuth: true, userId: user.id }
})

export const getUserData = cache(async() => {
    const { name, email, role, todoOrder, sessionVersion } = await verifyUser()
    return { name, email, role, todoOrder, sessionVersion }
})

// The role comes from the database, so a change applies right away
const getRole = async() => (await getUserData()).role

// For screens and actions that manage pages and sections
export const verifyAdmin = cache(async() => {
    const session = await verifySession()
    if(!canManagePages(await getRole())) redirect('/dashboard')
    return session
})

// For screens and actions that manage users
export const verifySuperAdmin = cache(async() => {
    const session = await verifySession()
    if(!canManageUsers(await getRole())) redirect('/dashboard')
    return session
})

export const getUsers = cache(async() => {
    await verifySuperAdmin()
    return db.select({ id: userTable.id, name: userTable.name, email: userTable.email, role: userTable.role }).from(userTable).orderBy(asc(userTable.id))
})

const todoColumns = { id: todoTable.id, subject: todoTable.subject, description: todoTable.description, done: todoTable.done, dueDate: todoTable.dueDate, priority: todoTable.priority, updatedAt: todoTable.updatedAt }

const dueSoonest = sql`${todoTable.dueDate} asc nulls last`
const highestPriority = sql`case ${todoTable.priority} ${sql.join(priorityNames.map((name) => sql`when ${name} then ${sql.raw(String(priorities[name].rank))}`), sql` `)} end desc`

// Open todos go first, except when the newest do
const todoOrderBy: Record<TodoOrder, SQL[]> = {
    due: [asc(todoTable.done), dueSoonest, highestPriority, desc(todoTable.id)],
    priority: [asc(todoTable.done), highestPriority, dueSoonest, desc(todoTable.id)],
    newest: [desc(todoTable.id)]
}

export const getTodoOrder = cache(async() => (await getUserData()).todoOrder)

export const getUser = cache(async(userId: number) => {
    await verifySuperAdmin()
    const [user] = await db.select({ id: userTable.id, name: userTable.name, email: userTable.email, sessionVersion: userTable.sessionVersion }).from(userTable).where(eq(userTable.id, userId)).limit(1)
    return user
})

// The todos of the current user, in the order they chose. All of them without a limit.
export const getTodos = cache(async(limit?: number) => {
    const { userId } = await verifySession()
    const query = db.select(todoColumns).from(todoTable).where(eq(todoTable.userId, userId)).orderBy(...todoOrderBy[await getTodoOrder()])
    return limit === undefined ? await query : await query.limit(limit)
})

// Only finds todos of the current user
export const getTodo = cache(async(todoId: number) => {
    const { userId } = await verifySession()
    const [todo] = await db.select(todoColumns).from(todoTable)
        .where(and(eq(todoTable.userId, userId), eq(todoTable.id, todoId))).limit(1)
    return todo
})

export const getLatestTodoId = cache(async() => {
    const { userId } = await verifySession()
    const [todo] = await db.select({ id: todoTable.id }).from(todoTable).where(eq(todoTable.userId, userId)).orderBy(desc(todoTable.id)).limit(1)
    return todo?.id
})

export const getSections = cache(async() => {
    await verifySession()
    return db.select({ id: sectionTable.id, name: sectionTable.name }).from(sectionTable).orderBy(asc(sectionTable.name))
})

// Every page with the name of its section, in the order they were created
export const getPages = cache(async() => {
    await verifySession()
    return db
        .select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, type: pagetable.type, sectionId: sectionTable.id, section: sectionTable.name })
        .from(pagetable)
        .innerJoin(sectionTable, eq(pagetable.sectionId, sectionTable.id))
        .orderBy(asc(pagetable.id))
})

// Every section with the pages the user can open, in sidebar order
export const getPagesBySection = cache(async() => {
    await verifySession()
    const [role, sections, pages] = await Promise.all([
        getRole(),
        db.select({ id: sectionTable.id, section: sectionTable.name }).from(sectionTable).orderBy(asc(sectionTable.position), asc(sectionTable.id)),
        db.select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, sectionId: pagetable.sectionId }).from(pagetable).orderBy(asc(pagetable.position), asc(pagetable.id))
    ])
    return sections.map((section) => ({
        ...section,
        pages: pages.filter((page) => page.sectionId === section.id && canOpenRoute(page.route, role))
    }))
})

// The number of columns, and the sections in order with the page each one shows
export const getDashboard = cache(async() => {
    await verifySession()
    // Both from the same moment, so a save in between can't mix old columns with new sections
    const { settings, sections } = await db.transaction(async (tx) => {
        const [settings] = await tx.select({ columns: dashboardSettingsTable.columns }).from(dashboardSettingsTable).limit(1)
        const sections = await tx.select({ title: dashboardSectionTable.title, width: dashboardSectionTable.width, height: dashboardSectionTable.height, page: { id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, type: pagetable.type } })
            .from(dashboardSectionTable)
            .innerJoin(pagetable, eq(dashboardSectionTable.pageId, pagetable.id))
            .orderBy(asc(dashboardSectionTable.position), asc(dashboardSectionTable.id))
        return { settings, sections }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
    return {
        columns: settings?.columns ?? defaultDashboardColumns,
        sections: sections.filter((section) => canShowOnDashboard(section.page))
    }
})

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

// The query behind getFields, for actions that need it inside a transaction
export function selectFields(tx: Transaction | typeof db, pageId: number){
    return tx
        .select({ id: fieldTable.id, label: fieldTable.label, type: fieldTable.type, required: fieldTable.required, options: fieldTable.options })
        .from(fieldTable)
        .where(eq(fieldTable.pageId, pageId))
        .orderBy(asc(fieldTable.position), asc(fieldTable.id))
}

export const getFields = cache(async(pageId: number) => {
    await verifySession()
    return selectFields(db, pageId)
})

// The ids of the pages that have fields, so entries can be added to them
export const getPageIdsWithFields = cache(async() => {
    await verifySession()
    const rows = await db.selectDistinct({ pageId: fieldTable.pageId }).from(fieldTable)
    return rows.map((row) => row.pageId)
})

// Newest first
export const getDocuments = cache(async(pageId: number, limit: number, offset = 0) => {
    await verifySession()
    return db.select({ id: documentTable.id, data: documentTable.data }).from(documentTable)
        .where(eq(documentTable.pageId, pageId)).orderBy(desc(documentTable.id)).limit(limit).offset(offset)
})

export const getDocument = cache(async(pageId: number, documentId: number) => {
    await verifySession()
    const [document] = await db.select({ id: documentTable.id, data: documentTable.data, updatedAt: documentTable.updatedAt }).from(documentTable)
        .where(and(eq(documentTable.pageId, pageId), eq(documentTable.id, documentId))).limit(1)
    return document
})

// The one document of a single page, if it was saved before
export const getSingleDocument = cache(async(pageId: number) => {
    await verifySession()
    const [document] = await db.select({ id: documentTable.id, data: documentTable.data, updatedAt: documentTable.updatedAt }).from(documentTable)
        .where(eq(documentTable.pageId, pageId)).orderBy(asc(documentTable.id)).limit(1)
    return document
})
