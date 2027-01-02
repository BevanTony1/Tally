import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import { cookies } from "next/headers"
import { cache } from 'react'
import { decrypt } from "./session"
import { redirect } from 'next/navigation'
import { billPaymentTable, billReceiptTable, billTable, cashMovementTable, customerTable, dashboardSectionTable, dashboardSettingsTable, documentTable, expenseCategoryTable, expenseTable, fieldTable, heldSaleLineTable, heldSaleTable, invoicePaymentTable, invoiceTable, itemBarcodeTable, itemTable, itemUnitTable, locationTable, pagetable, paymentMethodTable, purchaseOrderLineTable, purchaseOrderTable, quotationLineTable, quotationTable, receiptLineTable, receiptTable, returnLineTable, returnTable, rolePageTable, roleTable, saleLineTable, salePaymentTable, saleTable, sectionTable, shiftTable, stockBatchLineTable, stockBatchTable, stockCountLineTable, stockCountTable, stockEntryTable, supplierTable, todoTable, transferLineTable, transferTable, userTable } from '@/db/schema'
import type { HeldSale } from './held-sale-options'
import type { Unit } from './item-options'
import type { StockByLocation } from './location-options'
import type { ItemUnit } from './unit-options'
import { db } from '@/db/index'
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { selectTax } from './accounting'
import { itemBarcodes } from './barcodes'
import { billRoute } from './bill-options'
import type { MarginTax } from './cost-options'
import { defaultDashboardColumns, withColumns } from './dashboard-grid'
import { canManageCategories, expenseRoute } from './expense-options'
import { fullAccess, toPageAccess, viewAccess, type PageAccess, type PageAction } from './page-access'
import { canAddToRole, canShowOnDashboard, isOpenToEveryone, isSuperAdminRoute } from './page-routes'
import { roleKeys } from './roles'
import { countRoute } from './count-options'
import { countLineColumns } from './counts'
import { methodOrder } from './payment-methods'
import { cashKey, paymentMethodRoute, type PaidPart } from './payment-options'
import { openOrderStatuses } from './purchase-options'
import { quotationRoute } from './quotation-options'
import { returnRoute, type ReturnState } from './return-options'
import { shiftRoute } from './shift-options'
import { invoiceRoute } from './invoice-options'
import { invoiceIsReturned, invoicePaid, invoiceRefunded, invoiceReturned, returnRefunded, selectInvoiceOfSale } from './invoices'
import { selectShiftTotals } from './shifts'
import { priorities, priorityNames, todoStatuses, todoStatusNames, type TodoOrder } from './todo-options'

// The signed cookie, and the user it belongs to. The user is null once they were deleted or their password changed.
const loadSession = cache(async() => {
    const session = await decrypt((await cookies()).get('session')?.value)
    if(!session?.user) return null

    const [user] = await db.select({ id: userTable.id, name: userTable.name, email: userTable.email, roleId: userTable.roleId, roleKey: roleTable.key, todoOrder: userTable.todoOrder, sessionVersion: userTable.sessionVersion })
        .from(userTable).leftJoin(roleTable, eq(userTable.roleId, roleTable.id)).where(eq(userTable.id, session.user as number))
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
    const { name, email, todoOrder, sessionVersion } = await verifyUser()
    return { name, email, todoOrder, sessionVersion }
})

// Everything about roles comes from the database, so a change applies right away
export const isSuperAdmin = cache(async() => (await verifyUser()).roleKey === roleKeys.superAdmin)

// The pages that were added to the user's role, by route
const getRoleAccess = cache(async() => {
    const { roleId } = await verifyUser()
    if(roleId === null) return new Map<string, PageAccess>()
    const pages = await db.select({ route: pagetable.route, records: rolePageTable.records, canCreate: rolePageTable.canCreate, canEdit: rolePageTable.canEdit, canDelete: rolePageTable.canDelete })
        .from(rolePageTable).innerJoin(pagetable, eq(rolePageTable.pageId, pagetable.id)).where(eq(rolePageTable.roleId, roleId))
    return new Map(pages.map(({ route, ...access }) => [route, toPageAccess(route, access)]))
})

// Finds what the user can do on the page at a route. Loads the role once, for as many routes as needed.
const getAccessCheck = cache(async(): Promise<(route: string) => PageAccess | null> => {
    if(await isSuperAdmin()) return () => fullAccess
    const roleAccess = await getRoleAccess()
    return (route) => {
        if(isOpenToEveryone(route)) return fullAccess
        return isSuperAdminRoute(route) ? null : roleAccess.get(route) ?? null
    }
})

// What the user can do on the page at a route, or null when they can't open it
export const getPageAccess = cache(async(route: string) => (await getAccessCheck())(route))

// For screens and actions of a page. Pass action when opening the page isn't enough.
// itemFilter limits the page to the items the user can see. A role without the Items page works with all of them.
// canSeeCosts is for what things cost and how much is earned with them. Purchase Orders and Reports show that anyway, so it goes by those.
// They come with the access, because a role that is changed between two reads could give something that never belonged to it.
export const verifyPageAccess = cache(async(route: string, action?: PageAction) => {
    const { userId } = await verifySession()
    const getAccess = await getAccessCheck()
    const access = getAccess(route)
    if(!access || (action && !access[action])) redirect('/dashboard')
    return {
        userId, access, itemFilter: visibleItem(undefined, userId, getAccess('/item') ?? viewAccess),
        canSeeCosts: getAccess('/purchase') !== null || getAccess('/report') !== null
    }
})

// For screens and actions that manage pages, sections, the sidebar and the dashboard
export const verifyAdmin = cache(async() => verifyPageAccess('/page'))

// For screens and actions that manage users and roles
export const verifySuperAdmin = cache(async() => {
    const session = await verifySession()
    if(!await isSuperAdmin()) redirect('/dashboard')
    return session
})

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Checks the role again inside a transaction. Locking the super admins makes changes to them wait for each other,
// so someone who was just demoted can't finish a change, and two super admins can't demote each other.
export async function lockSuperAdmin(tx: Transaction, userId: number){
    const superAdminRole = tx.select({ id: roleTable.id }).from(roleTable).where(eq(roleTable.key, roleKeys.superAdmin))
    const superAdmins = await tx.select({ id: userTable.id }).from(userTable).where(inArray(userTable.roleId, superAdminRole)).orderBy(asc(userTable.id)).for('update')
    return superAdmins.some((user) => user.id === userId)
}

// Every role with how many pages and users it has, in the order they were created
export const getRoles = cache(async() => {
    await verifySuperAdmin()
    return db.select({
        id: roleTable.id,
        name: roleTable.name,
        key: roleTable.key,
        pageCount: db.$count(rolePageTable, eq(rolePageTable.roleId, roleTable.id)),
        userCount: db.$count(userTable, eq(userTable.roleId, roleTable.id))
    }).from(roleTable).orderBy(asc(roleTable.id))
})

export const getRole = cache(async(roleId: number) => {
    await verifySuperAdmin()
    const [role] = await db.select({ id: roleTable.id, name: roleTable.name, key: roleTable.key, updatedAt: roleTable.updatedAt }).from(roleTable).where(eq(roleTable.id, roleId)).limit(1)
    if(!role) return undefined
    const [pages, [{ userCount }]] = await Promise.all([
        db.select({ pageId: rolePageTable.pageId, records: rolePageTable.records, canCreate: rolePageTable.canCreate, canEdit: rolePageTable.canEdit, canDelete: rolePageTable.canDelete }).from(rolePageTable).where(eq(rolePageTable.roleId, roleId)),
        db.select({ userCount: count() }).from(userTable).where(eq(userTable.roleId, roleId))
    ])
    return { ...role, pages, userCount }
})

export const getUsers = cache(async() => {
    await verifySuperAdmin()
    return db.select({ id: userTable.id, name: userTable.name, email: userTable.email, roleId: userTable.roleId }).from(userTable).orderBy(asc(userTable.id))
})

const todoColumns = { id: todoTable.id, subject: todoTable.subject, description: todoTable.description, status: todoTable.status, dueDate: todoTable.dueDate, priority: todoTable.priority, updatedAt: todoTable.updatedAt }

const closedLast = inArray(todoTable.status, todoStatusNames.filter((name) => todoStatuses[name].isClosed))
const dueSoonest = sql`${todoTable.dueDate} asc nulls last`
const highestPriority = sql`case ${todoTable.priority} ${sql.join(priorityNames.map((name) => sql`when ${name} then ${sql.raw(String(priorities[name].rank))}`), sql` `)} end desc`

// Open todos go first, except when the newest do
const todoOrderBy: Record<TodoOrder, SQL[]> = {
    due: [closedLast, dueSoonest, highestPriority, desc(todoTable.id)],
    priority: [closedLast, highestPriority, dueSoonest, desc(todoTable.id)],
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

// The items someone can see with this access. Pass itemId to only find that one.
export const visibleItem = (itemId: number | undefined, userId: number, access: PageAccess) => and(
    itemId === undefined ? undefined : eq(itemTable.id, itemId),
    access.records === 'own' ? eq(itemTable.createdById, userId) : undefined
)

// How much of an item there is, without zeros at the end, like 12 or 2.5
const onHand = sql<string>`(select trim_scale(coalesce(sum(s.quantity), 0))::text from ${stockEntryTable} s where s.item_id = "items"."id")`

// The same for each location that ever had some
const stockByLocation = sql<StockByLocation>`(select coalesce(json_object_agg(t.location_id, t.quantity), '{}'::json) from (select s.location_id, trim_scale(sum(s.quantity))::text as quantity from ${stockEntryTable} s where s.item_id = "items"."id" group by s.location_id) t)`

// Less than the minimum, in all locations together. An item without a minimum is never low.
const isLow = sql<boolean>`("items"."has_stock" and coalesce("items"."minimum_stock" > ${onHand}::numeric, false))`
const minimumStock = sql<string | null>`trim_scale("items"."minimum_stock")::text`

// The other units of an item, the smallest first
const itemUnits = sql<ItemUnit[]>`(select coalesce(json_agg(json_build_object('unit', u.unit, 'size', trim_scale(u.size)::text, 'price', u.price::text) order by u.size, u.id), '[]'::json) from ${itemUnitTable} u where u.item_id = "items"."id")`
// Only those that can be sold
const sellUnits = sql<ItemUnit[]>`(select coalesce(json_agg(json_build_object('unit', u.unit, 'size', trim_scale(u.size)::text, 'price', u.price::text) order by u.size, u.id), '[]'::json) from ${itemUnitTable} u where u.item_id = "items"."id" and u.price is not null)`
// Without the prices, because buying doesn't need them
const buyUnits = sql<Omit<ItemUnit, 'price'>[]>`(select coalesce(json_agg(json_build_object('unit', u.unit, 'size', trim_scale(u.size)::text) order by u.size, u.id), '[]'::json) from ${itemUnitTable} u where u.item_id = "items"."id")`

const itemColumns = {
    id: itemTable.id, name: itemTable.name, sku: itemTable.sku, unit: itemTable.unit, category: itemTable.category, price: itemTable.price,
    hasStock: itemTable.hasStock, minimumStock, barcodes: itemBarcodes, description: itemTable.description, createdBy: userTable.name, onHand, isLow
}

// Not even sent to the browser for someone who can't see it
const costColumn = (canSeeCosts: boolean) => ({ cost: canSeeCosts ? itemTable.cost : sql<string | null>`null` })

// The tax that margins leave out, or null for someone who can't see costs
export const getMarginTax = cache(async(): Promise<MarginTax> => {
    const { canSeeCosts } = await verifyPageAccess('/item')
    if(!canSeeCosts) return null
    const { mode, rate } = await selectTax(db)
    return { mode, rate }
})

// The items the user can see, newest first
export const getItems = cache(async(limit?: number) => {
    const { userId, access, canSeeCosts } = await verifyPageAccess('/item')
    const query = db.select({ ...itemColumns, ...costColumn(canSeeCosts) }).from(itemTable).leftJoin(userTable, eq(itemTable.createdById, userTable.id))
        .where(visibleItem(undefined, userId, access)).orderBy(desc(itemTable.id))
    return limit === undefined ? await query : await query.limit(limit)
})

export const getItem = cache(async(itemId: number) => {
    const { userId, access, canSeeCosts } = await verifyPageAccess('/item')
    const [item] = await db.select({ ...itemColumns, ...costColumn(canSeeCosts), units: itemUnits, stock: stockByLocation, updatedAt: itemTable.updatedAt }).from(itemTable).leftJoin(userTable, eq(itemTable.createdById, userTable.id))
        .where(visibleItem(itemId, userId, access)).limit(1)
    return item
})

// The batches of an item that aren't gone yet, in the order they go out
export const getItemBatches = cache(async(itemId: number) => {
    const { userId, access, canSeeCosts } = await verifyPageAccess('/item')
    if(!canSeeCosts) return []
    const left = sql`sum(${stockBatchLineTable.quantity})`
    return db.select({
        id: stockBatchTable.entryId, date: stockEntryTable.date, type: stockEntryTable.type, reason: stockEntryTable.reason, left: sql<string>`trim_scale(${left})::text`,
        // The value goes by the exact cost, which can have more decimals
        cost: sql<string | null>`round(${stockBatchTable.cost}, 2)::text`, value: sql<string | null>`round(${left} * ${stockBatchTable.cost}, 2)::text`
    }).from(stockBatchTable).innerJoin(itemTable, eq(stockBatchTable.itemId, itemTable.id)).innerJoin(stockEntryTable, eq(stockBatchTable.entryId, stockEntryTable.id)).innerJoin(stockBatchLineTable, eq(stockBatchLineTable.batchId, stockBatchTable.entryId))
        .where(visibleItem(itemId, userId, access)).groupBy(stockBatchTable.entryId, stockEntryTable.id).having(sql`${left} > 0`).orderBy(asc(stockEntryTable.date), asc(stockBatchTable.entryId))
})

// The last item the user added themselves, so a new item someone else adds doesn't matter
export const getLatestItemId = cache(async() => {
    const { userId } = await verifyPageAccess('/item')
    const [item] = await db.select({ id: itemTable.id }).from(itemTable).where(eq(itemTable.createdById, userId)).orderBy(desc(itemTable.id)).limit(1)
    return item?.id
})

// What still has to arrive from orders that were placed, in the unit of the item
const onOrder = sql<string>`(select trim_scale(coalesce(sum((l.quantity - (select coalesce(sum(r.quantity), 0) from ${receiptLineTable} r where r.order_line_id = l.id)) * l.unit_size), 0))::text
    from ${purchaseOrderLineTable} l join ${purchaseOrderTable} o on o.id = l.order_id where l.item_id = "items"."id" and o.status in ${openOrderStatuses})`

// The items below their minimum that the user can see, the ones with the smallest part of it left first
export const getLowStock = cache(async(limit?: number) => {
    const { itemFilter } = await verifyPageAccess('/low-stock')
    const query = db.select({
        id: itemTable.id, name: itemTable.name, sku: itemTable.sku, category: itemTable.category, unit: itemTable.unit, onHand,
        minimumStock: sql<string>`${minimumStock}`, short: sql<string>`trim_scale("items"."minimum_stock" - ${onHand}::numeric)::text`, onOrder
    }).from(itemTable).where(and(isLow, itemFilter)).orderBy(sql`${onHand}::numeric / "items"."minimum_stock"`, asc(itemTable.name), asc(itemTable.id))
    return limit === undefined ? await query : await query.limit(limit)
})

// The items that stock can be added to or taken from, by name
export const getStockItems = cache(async(route: '/stock' | '/transfer') => {
    const { itemFilter } = await verifyPageAccess(route, 'canCreate')
    return db.select({ id: itemTable.id, name: itemTable.name, sku: itemTable.sku, barcodes: itemBarcodes, unit: itemTable.unit, onHand, stock: stockByLocation })
        .from(itemTable).leftJoin(userTable, eq(itemTable.createdById, userTable.id))
        .where(and(eq(itemTable.hasStock, true), itemFilter)).orderBy(asc(itemTable.name), asc(itemTable.id))
})

// The newest changes in stock, of the items the user can see
export const getStockEntries = cache(async(limit: number) => {
    const { itemFilter } = await verifyPageAccess('/stock')
    return db.select({
        id: stockEntryTable.id, type: stockEntryTable.type, quantity: sql<string>`trim_scale(${stockEntryTable.quantity})::text`, date: stockEntryTable.date,
        reason: stockEntryTable.reason, item: itemTable.name, sku: itemTable.sku, unit: itemTable.unit, location: locationTable.name, createdBy: userTable.name
    }).from(stockEntryTable).innerJoin(itemTable, eq(stockEntryTable.itemId, itemTable.id)).innerJoin(locationTable, eq(stockEntryTable.locationId, locationTable.id)).leftJoin(userTable, eq(stockEntryTable.createdById, userTable.id))
        .where(itemFilter).orderBy(desc(stockEntryTable.id)).limit(limit)
})

// The last entry the user added, to start a fresh form after it
export const getLatestStockEntryId = cache(async() => {
    const { userId } = await verifyPageAccess('/stock')
    const [entry] = await db.select({ id: stockEntryTable.id }).from(stockEntryTable).where(eq(stockEntryTable.createdById, userId)).orderBy(desc(stockEntryTable.id)).limit(1)
    return entry?.id
})

// Everyone who works with stock can choose from all of them. Only names, so it needs no access to the page of the locations.
export const getLocationOptions = cache(async() => {
    await verifySession()
    return db.select({ id: locationTable.id, name: locationTable.name }).from(locationTable).orderBy(asc(locationTable.name), asc(locationTable.id))
})

const locationColumns = { id: locationTable.id, name: locationTable.name, address: locationTable.address, createdBy: userTable.name }

// By name
export const getLocations = cache(async() => {
    await verifyPageAccess('/location')
    return db.select(locationColumns).from(locationTable).leftJoin(userTable, eq(locationTable.createdById, userTable.id)).orderBy(asc(locationTable.name), asc(locationTable.id))
})

export const getLocation = cache(async(locationId: number) => {
    await verifyPageAccess('/location')
    const [location] = await db.select({ ...locationColumns, updatedAt: locationTable.updatedAt }).from(locationTable)
        .leftJoin(userTable, eq(locationTable.createdById, userTable.id)).where(eq(locationTable.id, locationId)).limit(1)
    return location
})

export const getLatestLocationId = cache(async() => {
    const { userId } = await verifyPageAccess('/location')
    const [location] = await db.select({ id: locationTable.id }).from(locationTable).where(eq(locationTable.createdById, userId)).orderBy(desc(locationTable.id)).limit(1)
    return location?.id
})

const paymentMethodColumns = {
    id: paymentMethodTable.id, name: paymentMethodTable.name, forSales: paymentMethodTable.forSales, forPurchases: paymentMethodTable.forPurchases,
    isCash: sql<boolean>`${eq(paymentMethodTable.key, cashKey)}`, createdBy: userTable.name
}

// To manage them. The forms get what can be chosen from selectPaymentOptions.
export const getPaymentMethods = cache(async() => {
    await verifyPageAccess(paymentMethodRoute)
    return db.select(paymentMethodColumns).from(paymentMethodTable).leftJoin(userTable, eq(paymentMethodTable.createdById, userTable.id)).orderBy(...methodOrder)
})

export const getPaymentMethod = cache(async(methodId: number) => {
    await verifyPageAccess(paymentMethodRoute)
    const [method] = await db.select({ ...paymentMethodColumns, updatedAt: paymentMethodTable.updatedAt }).from(paymentMethodTable)
        .leftJoin(userTable, eq(paymentMethodTable.createdById, userTable.id)).where(eq(paymentMethodTable.id, methodId)).limit(1)
    return method
})

export const getLatestPaymentMethodId = cache(async() => {
    const { userId } = await verifyPageAccess(paymentMethodRoute)
    const [method] = await db.select({ id: paymentMethodTable.id }).from(paymentMethodTable).where(eq(paymentMethodTable.createdById, userId)).orderBy(desc(paymentMethodTable.id)).limit(1)
    return method?.id
})

// The lines of a count with items the user can see. A count without any of those is hidden.
const visibleCountLine = (itemFilter: SQL | undefined) => sql`l.count_id = "stock_counts"."id" and ${itemFilter ?? sql`true`}`

// The newest stock counts, with how far they are
export const getCounts = cache(async(limit: number) => {
    const { itemFilter } = await verifyPageAccess(countRoute)
    const lines = sql`${stockCountLineTable} l join ${itemTable} on ${itemTable.id} = l.item_id where ${visibleCountLine(itemFilter)}`
    return db.select({
        id: stockCountTable.id, location: locationTable.name, category: stockCountTable.category, startedAt: stockCountTable.createdAt, finishedAt: stockCountTable.finishedAt, createdBy: userTable.name,
        items: sql<number>`(select count(*)::int from ${lines})`, counted: sql<number>`(select count(l.counted)::int from ${lines})`,
        differences: sql<number>`(select count(*)::int from ${lines} and l.counted <> l.expected)`
    }).from(stockCountTable).innerJoin(locationTable, eq(stockCountTable.locationId, locationTable.id)).leftJoin(userTable, eq(stockCountTable.createdById, userTable.id))
        .where(itemFilter && sql`exists (select 1 from ${lines})`).orderBy(desc(stockCountTable.id)).limit(limit)
})

// One stock count with its items, by name. What was expected is only there for items that were counted.
export const getCount = cache(async(countId: number) => {
    const { itemFilter } = await verifyPageAccess(countRoute)
    const finisher = alias(userTable, 'finisher')
    const [stockCount] = await db.select({
        id: stockCountTable.id, location: locationTable.name, category: stockCountTable.category, note: stockCountTable.note, startedAt: stockCountTable.createdAt, finishedAt: stockCountTable.finishedAt,
        createdBy: userTable.name, finishedBy: finisher.name, items: sql<number>`(select count(*)::int from ${stockCountLineTable} l where l.count_id = "stock_counts"."id")`
    }).from(stockCountTable).innerJoin(locationTable, eq(stockCountTable.locationId, locationTable.id))
        .leftJoin(userTable, eq(stockCountTable.createdById, userTable.id)).leftJoin(finisher, eq(stockCountTable.finishedById, finisher.id)).where(eq(stockCountTable.id, countId)).limit(1)
    if(!stockCount) return undefined
    const lines = await db.select(countLineColumns).from(stockCountLineTable).innerJoin(itemTable, eq(stockCountLineTable.itemId, itemTable.id)).leftJoin(userTable, eq(stockCountLineTable.countedById, userTable.id))
        .where(and(eq(stockCountLineTable.countId, countId), itemFilter)).orderBy(asc(itemTable.name), asc(itemTable.id))
    // Not found when the user can't see any of the items
    if(itemFilter && lines.length === 0) return undefined
    const { items, ...details } = stockCount
    return { ...details, lines, hasEveryItem: lines.length === items }
})

export const getLatestCountId = cache(async() => {
    const { userId } = await verifyPageAccess(countRoute)
    const [latest] = await db.select({ id: stockCountTable.id }).from(stockCountTable).where(eq(stockCountTable.createdById, userId)).orderBy(desc(stockCountTable.id)).limit(1)
    return latest?.id
})

// The categories of the items that can be counted. The ones without a category have an empty name.
export const getCountCategories = cache(async() => {
    const { itemFilter } = await verifyPageAccess(countRoute, 'canCreate')
    const rows = await db.selectDistinct({ category: itemTable.category }).from(itemTable).where(and(eq(itemTable.hasStock, true), itemFilter)).orderBy(asc(itemTable.category))
    return rows.map((row) => row.category)
})

const fromLocation = alias(locationTable, 'from_location')
const toLocation = alias(locationTable, 'to_location')
const transferColumns = { id: transferTable.id, date: transferTable.date, from: fromLocation.name, to: toLocation.name, note: transferTable.note, createdBy: userTable.name }

// The lines of a transfer with items the user can see, like in the stock entries. A transfer without any of those is hidden.
const visibleTransferLine = (itemFilter: SQL | undefined) => sql`l.transfer_id = "transfers"."id" and ${itemFilter ?? sql`true`}`

// The newest transfers, with the names of the items
export const getTransfers = cache(async(limit: number) => {
    const { itemFilter } = await verifyPageAccess('/transfer')
    const visibleLine = visibleTransferLine(itemFilter)
    return db.select({
        ...transferColumns,
        items: sql<string>`(select string_agg(${itemTable.name}, ', ' order by l.position, l.id) from ${transferLineTable} l join ${itemTable} on ${itemTable.id} = l.item_id where ${visibleLine})`
    }).from(transferTable).innerJoin(fromLocation, eq(transferTable.fromId, fromLocation.id)).innerJoin(toLocation, eq(transferTable.toId, toLocation.id))
        .leftJoin(userTable, eq(transferTable.createdById, userTable.id))
        .where(sql`exists (select 1 from ${transferLineTable} l join ${itemTable} on ${itemTable.id} = l.item_id where ${visibleLine})`).orderBy(desc(transferTable.id)).limit(limit)
})

export const getTransfer = cache(async(transferId: number) => {
    const { itemFilter } = await verifyPageAccess('/transfer')
    const [transfer] = await db.select(transferColumns).from(transferTable).innerJoin(fromLocation, eq(transferTable.fromId, fromLocation.id)).innerJoin(toLocation, eq(transferTable.toId, toLocation.id))
        .leftJoin(userTable, eq(transferTable.createdById, userTable.id)).where(eq(transferTable.id, transferId)).limit(1)
    if(!transfer) return undefined
    const lines = await db.select({ id: transferLineTable.id, item: itemTable.name, sku: itemTable.sku, unit: itemTable.unit, quantity: sql<string>`trim_scale(${transferLineTable.quantity})::text` })
        .from(transferLineTable).innerJoin(itemTable, eq(transferLineTable.itemId, itemTable.id)).where(and(eq(transferLineTable.transferId, transferId), itemFilter)).orderBy(asc(transferLineTable.position), asc(transferLineTable.id))
    // Not found when the user can't see any of the items
    return lines.length === 0 ? undefined : { ...transfer, lines }
})

export const getLatestTransferId = cache(async() => {
    const { userId } = await verifyPageAccess('/transfer')
    const [transfer] = await db.select({ id: transferTable.id }).from(transferTable).where(eq(transferTable.createdById, userId)).orderBy(desc(transferTable.id)).limit(1)
    return transfer?.id
})

const supplierColumns = {
    id: supplierTable.id, name: supplierTable.name, contactPerson: supplierTable.contactPerson, phone: supplierTable.phone,
    email: supplierTable.email, address: supplierTable.address, paymentTerms: supplierTable.paymentTerms, createdBy: userTable.name
}

// By name
export const getSuppliers = cache(async() => {
    await verifyPageAccess('/supplier')
    return db.select(supplierColumns).from(supplierTable).leftJoin(userTable, eq(supplierTable.createdById, userTable.id)).orderBy(asc(supplierTable.name), asc(supplierTable.id))
})

export const getSupplier = cache(async(supplierId: number) => {
    await verifyPageAccess('/supplier')
    const [supplier] = await db.select({ ...supplierColumns, updatedAt: supplierTable.updatedAt }).from(supplierTable)
        .leftJoin(userTable, eq(supplierTable.createdById, userTable.id)).where(eq(supplierTable.id, supplierId)).limit(1)
    return supplier
})

export const getLatestSupplierId = cache(async() => {
    const { userId } = await verifyPageAccess('/supplier')
    const [supplier] = await db.select({ id: supplierTable.id }).from(supplierTable).where(eq(supplierTable.createdById, userId)).orderBy(desc(supplierTable.id)).limit(1)
    return supplier?.id
})

// The same rounding as lineCents in amounts.ts
const orderTotalText = sql<string>`(select coalesce(sum(round(l.quantity * l.cost, 2)), 0.00)::text from ${purchaseOrderLineTable} l where l.order_id = "purchase_orders"."id")`

// The newest orders
export const getPurchaseOrders = cache(async(limit: number) => {
    await verifyPageAccess('/purchase')
    return db.select({
        id: purchaseOrderTable.id, supplier: supplierTable.name, orderDate: purchaseOrderTable.orderDate, expectedDate: purchaseOrderTable.expectedDate,
        status: purchaseOrderTable.status, total: orderTotalText, createdBy: userTable.name
    }).from(purchaseOrderTable).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id)).leftJoin(userTable, eq(purchaseOrderTable.createdById, userTable.id))
        .orderBy(desc(purchaseOrderTable.id)).limit(limit)
})

// The orders that something can still arrive for, with what that costs. The ones that are expected first go first.
export const getOpenPurchaseOrders = cache(async(limit: number) => {
    await verifyPageAccess('/purchase')
    // Rounded for each line, like the total of an order
    const amount = sql`(select coalesce(sum(round((l.quantity - (select coalesce(sum(r.quantity), 0) from ${receiptLineTable} r where r.order_line_id = l.id)) * l.cost, 2)), 0.00) from ${purchaseOrderLineTable} l where l.order_id = "purchase_orders"."id")`
    const rows = await db.select({
        id: purchaseOrderTable.id, supplier: supplierTable.name, expectedDate: purchaseOrderTable.expectedDate, amount: sql<string>`${amount}::text`,
        // Of all open orders, also the ones past the limit
        orderCount: sql<number>`(count(*) over ())::int`, openAmount: sql<string>`(sum(${amount}) over ())::text`
    }).from(purchaseOrderTable).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id))
        .where(inArray(purchaseOrderTable.status, openOrderStatuses)).orderBy(sql`${purchaseOrderTable.expectedDate} asc nulls last`, asc(purchaseOrderTable.id)).limit(limit)
    return {
        orders: rows.map(({ id, supplier, expectedDate, amount }) => ({ id, supplier, expectedDate, amount })),
        orderCount: rows[0]?.orderCount ?? 0,
        amount: rows[0]?.openAmount ?? '0.00'
    }
})

// The unit of a line of an order. orderedUnit is null for the one of the item.
const orderLineUnit = {
    unit: sql<Unit>`coalesce(${purchaseOrderLineTable.unit}, ${itemTable.unit})`, ownUnit: itemTable.unit, orderedUnit: purchaseOrderLineTable.unit,
    unitSize: sql<string>`trim_scale(${purchaseOrderLineTable.unitSize})::text`
}

// The lines of orders, in the unit they were ordered in, with how much of each arrived. Also for actions that need it inside a transaction.
export function selectOrderLines(tx: Transaction | typeof db, orderIds: number[]){
    return tx.select({
        id: purchaseOrderLineTable.id, orderId: purchaseOrderLineTable.orderId, itemId: purchaseOrderLineTable.itemId,
        item: itemTable.name, sku: itemTable.sku, hasStock: itemTable.hasStock, ...orderLineUnit,
        quantity: sql<string>`trim_scale(${purchaseOrderLineTable.quantity})::text`,
        cost: purchaseOrderLineTable.cost,
        received: sql<string>`(select trim_scale(coalesce(sum(r.quantity), 0))::text from ${receiptLineTable} r where r.order_line_id = "purchase_order_lines"."id")`,
        remaining: sql<string>`trim_scale(${purchaseOrderLineTable.quantity} - (select coalesce(sum(r.quantity), 0) from ${receiptLineTable} r where r.order_line_id = "purchase_order_lines"."id"))::text`
    }).from(purchaseOrderLineTable).innerJoin(itemTable, eq(purchaseOrderLineTable.itemId, itemTable.id))
        .where(inArray(purchaseOrderLineTable.orderId, orderIds)).orderBy(asc(purchaseOrderLineTable.position), asc(purchaseOrderLineTable.id))
}

export const getPurchaseOrder = cache(async(orderId: number) => {
    await verifyPageAccess('/purchase')
    const [order] = await db.select({
        id: purchaseOrderTable.id, supplierId: purchaseOrderTable.supplierId, supplier: supplierTable.name, orderDate: purchaseOrderTable.orderDate, expectedDate: purchaseOrderTable.expectedDate,
        status: purchaseOrderTable.status, notes: purchaseOrderTable.notes, createdBy: userTable.name, updatedAt: purchaseOrderTable.updatedAt
    }).from(purchaseOrderTable).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id)).leftJoin(userTable, eq(purchaseOrderTable.createdById, userTable.id))
        .where(eq(purchaseOrderTable.id, orderId)).limit(1)
    return order && { ...order, lines: await selectOrderLines(db, [orderId]) }
})

export const getLatestPurchaseOrderId = cache(async() => {
    const { userId } = await verifyPageAccess('/purchase')
    const [order] = await db.select({ id: purchaseOrderTable.id }).from(purchaseOrderTable).where(eq(purchaseOrderTable.createdById, userId)).orderBy(desc(purchaseOrderTable.id)).limit(1)
    return order?.id
})

// The items that can be ordered: the ones the user can see, and the ones that are in the order already
export function orderableItem(itemFilter: SQL | undefined, orderId: number | null){
    if(!itemFilter || orderId === null) return itemFilter
    return or(itemFilter, inArray(itemTable.id, db.select({ id: purchaseOrderLineTable.itemId }).from(purchaseOrderLineTable).where(eq(purchaseOrderLineTable.orderId, orderId))))
}

// What an order can be made of. Only names, so it needs no access to the pages of the suppliers and items.
export const getOrderOptions = cache(async(orderId: number | null) => {
    const { itemFilter } = await verifyPageAccess('/purchase')
    const [suppliers, items] = await Promise.all([
        db.select({ id: supplierTable.id, name: supplierTable.name }).from(supplierTable).orderBy(asc(supplierTable.name), asc(supplierTable.id)),
        db.select({ id: itemTable.id, name: itemTable.name, sku: itemTable.sku, barcodes: itemBarcodes, unit: itemTable.unit, units: buyUnits }).from(itemTable).where(orderableItem(itemFilter, orderId)).orderBy(asc(itemTable.name), asc(itemTable.id))
    ])
    return { suppliers, items }
})

// The orders something can still arrive from, with what is left of each line
export const getOpenOrders = cache(async() => {
    await verifyPageAccess('/receiving', 'canCreate')
    const orders = await db.select({ id: purchaseOrderTable.id, supplier: supplierTable.name, orderDate: purchaseOrderTable.orderDate })
        .from(purchaseOrderTable).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id))
        .where(inArray(purchaseOrderTable.status, openOrderStatuses)).orderBy(desc(purchaseOrderTable.id))
    const lines = orders.length === 0 ? [] : await selectOrderLines(db, orders.map((order) => order.id))
    const barcodes = lines.length === 0 ? [] : await db.select({ itemId: itemBarcodeTable.itemId, code: itemBarcodeTable.code, unit: itemBarcodeTable.unit }).from(itemBarcodeTable).where(inArray(itemBarcodeTable.itemId, lines.map((line) => line.itemId)))
    const getBarcodes = (itemId: number) => barcodes.flatMap(({ code, unit, ...barcode }) => barcode.itemId === itemId ? [{ code, unit }] : [])
    return orders.map((order) => ({
        ...order,
        // Without the costs, because receiving something doesn't need them
        lines: lines.filter((line) => line.orderId === order.id && Number(line.remaining) > 0).map(({ id, itemId, item, sku, unit, ownUnit, unitSize, quantity, remaining }) => ({ id, item, sku, barcodes: getBarcodes(itemId), unit, ownUnit, unitSize, quantity, remaining }))
    }))
})

const receiptColumns = {
    id: receiptTable.id, orderId: receiptTable.orderId, supplier: supplierTable.name, date: receiptTable.date, location: locationTable.name, note: receiptTable.note, createdBy: userTable.name
}

// The newest receipts, with the names of the items
export const getReceipts = cache(async(limit: number) => {
    await verifyPageAccess('/receiving')
    return db.select({
        ...receiptColumns,
        items: sql<string>`(select string_agg(i.name, ', ' order by l.position, l.id) from ${receiptLineTable} r join ${purchaseOrderLineTable} l on l.id = r.order_line_id join ${itemTable} i on i.id = l.item_id where r.receipt_id = "receipts"."id")`
    }).from(receiptTable).innerJoin(purchaseOrderTable, eq(receiptTable.orderId, purchaseOrderTable.id)).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id))
        .innerJoin(locationTable, eq(receiptTable.locationId, locationTable.id)).leftJoin(userTable, eq(receiptTable.createdById, userTable.id)).orderBy(desc(receiptTable.id)).limit(limit)
})

export const getReceipt = cache(async(receiptId: number) => {
    await verifyPageAccess('/receiving')
    const [receipt] = await db.select(receiptColumns).from(receiptTable).innerJoin(purchaseOrderTable, eq(receiptTable.orderId, purchaseOrderTable.id)).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id))
        .innerJoin(locationTable, eq(receiptTable.locationId, locationTable.id)).leftJoin(userTable, eq(receiptTable.createdById, userTable.id)).where(eq(receiptTable.id, receiptId)).limit(1)
    if(!receipt) return undefined
    const lines = await db.select({ id: purchaseOrderLineTable.id, item: itemTable.name, sku: itemTable.sku, ...orderLineUnit, quantity: sql<string>`trim_scale(${receiptLineTable.quantity})::text` })
        .from(receiptLineTable).innerJoin(purchaseOrderLineTable, eq(receiptLineTable.orderLineId, purchaseOrderLineTable.id)).innerJoin(itemTable, eq(purchaseOrderLineTable.itemId, itemTable.id))
        .where(eq(receiptLineTable.receiptId, receiptId)).orderBy(asc(purchaseOrderLineTable.position), asc(purchaseOrderLineTable.id))
    return { ...receipt, lines }
})

export const getLatestReceiptId = cache(async() => {
    const { userId } = await verifyPageAccess('/receiving')
    const [receipt] = await db.select({ id: receiptTable.id }).from(receiptTable).where(eq(receiptTable.createdById, userId)).orderBy(desc(receiptTable.id)).limit(1)
    return receipt?.id
})

// Which bill a receipt is on, or null when it has none yet. Undefined for who can't open the bills.
export const getReceiptBill = cache(async(receiptId: number) => {
    if(!await getPageAccess(billRoute)) return undefined
    const [found] = await db.select({ billId: billReceiptTable.billId }).from(billReceiptTable).where(eq(billReceiptTable.receiptId, receiptId)).limit(1)
    return found?.billId ?? null
})

// What a receipt costs on the purchase order. Rounded for each line, like the total of an order.
const receiptAmount = sql<string>`(select coalesce(sum(round(r.quantity * l.cost, 2)), 0.00)::text from ${receiptLineTable} r join ${purchaseOrderLineTable} l on l.id = r.order_line_id where r.receipt_id = "receipts"."id")`

const billPaid = sql`(select coalesce(sum(p.amount), 0.00) from ${billPaymentTable} p where p.bill_id = "supplier_bills"."id")`

const billColumns = {
    id: billTable.id, supplierId: billTable.supplierId, supplier: supplierTable.name, number: billTable.number, billDate: billTable.billDate, dueDate: billTable.dueDate,
    amount: billTable.amount, paid: sql<string>`${billPaid}::text`, createdBy: userTable.name
}

// All that still have to be paid, by when they are due, so none of them is ever missing. After that the newest paid ones, up to the limit.
export const getBills = cache(async(paidLimit: number) => {
    await verifyPageAccess(billRoute)
    const isOpen = sql`${billTable.amount} > ${billPaid}`
    // Both from the same moment, so a payment in between can't leave a bill out
    return db.transaction(async (tx) => {
        const select = () => tx.select(billColumns).from(billTable).innerJoin(supplierTable, eq(billTable.supplierId, supplierTable.id)).leftJoin(userTable, eq(billTable.createdById, userTable.id))
        const open = await select().where(isOpen).orderBy(asc(billTable.dueDate), asc(billTable.id))
        const paid = await select().where(sql`not ${isOpen}`).orderBy(desc(billTable.id)).limit(paidLimit)
        return { open, paid }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
})

// The bills that still have to be paid, the ones that are due first at the top. today is the day of the user.
export const getBillsToPay = cache(async(today: string, limit: number) => {
    await verifyPageAccess(billRoute)
    const left = sql`(${billTable.amount} - ${billPaid})`
    const rows = await db.select({
        id: billTable.id, supplier: supplierTable.name, dueDate: billTable.dueDate, left: sql<string>`${left}::text`,
        // Of all of them, also the ones past the limit
        billCount: sql<number>`(count(*) over ())::int`, total: sql<string>`(sum(${left}) over ())::text`,
        overdue: sql<string>`(coalesce(sum(${left}) filter (where ${billTable.dueDate} < ${today}) over (), 0.00))::text`
    }).from(billTable).innerJoin(supplierTable, eq(billTable.supplierId, supplierTable.id)).where(sql`${left} > 0`).orderBy(asc(billTable.dueDate), asc(billTable.id)).limit(limit)
    return {
        bills: rows.map(({ id, supplier, dueDate, left }) => ({ id, supplier, dueDate, left })),
        billCount: rows[0]?.billCount ?? 0,
        total: rows[0]?.total ?? '0.00',
        overdue: rows[0]?.overdue ?? '0.00'
    }
})

const billReceiptColumns = { id: receiptTable.id, orderId: receiptTable.orderId, date: receiptTable.date, note: receiptTable.note, amount: receiptAmount }

export const getBill = cache(async(billId: number) => {
    await verifyPageAccess(billRoute)
    // All from the same moment, so what was paid always matches the payments
    return db.transaction(async (tx) => {
        const [bill] = await tx.select({ ...billColumns, note: billTable.note, updatedAt: billTable.updatedAt }).from(billTable)
            .innerJoin(supplierTable, eq(billTable.supplierId, supplierTable.id)).leftJoin(userTable, eq(billTable.createdById, userTable.id)).where(eq(billTable.id, billId)).limit(1)
        if(!bill) return undefined
        const receipts = await tx.select(billReceiptColumns).from(billReceiptTable).innerJoin(receiptTable, eq(billReceiptTable.receiptId, receiptTable.id)).where(eq(billReceiptTable.billId, billId)).orderBy(asc(receiptTable.id))
        const payments = await tx.select({ id: billPaymentTable.id, date: billPaymentTable.date, amount: billPaymentTable.amount, method: paymentMethodTable.name, note: billPaymentTable.note, createdBy: userTable.name })
            .from(billPaymentTable).innerJoin(paymentMethodTable, eq(billPaymentTable.method, paymentMethodTable.key)).leftJoin(userTable, eq(billPaymentTable.createdById, userTable.id)).where(eq(billPaymentTable.billId, billId)).orderBy(asc(billPaymentTable.id))
        return { ...bill, receipts, payments }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
})

const isUnbilled = sql`not exists (select 1 from ${billReceiptTable} b where b.receipt_id = "receipts"."id")`

export const getUnbilledCount = cache(async() => {
    await verifyPageAccess(billRoute)
    return db.$count(receiptTable, isUnbilled)
})

// The suppliers with deliveries that have no bill yet, and those deliveries with the newest first
export const getUnbilledReceipts = cache(async() => {
    await verifyPageAccess(billRoute, 'canCreate')
    const receipts = await db.select({ ...billReceiptColumns, supplierId: supplierTable.id, supplier: supplierTable.name, paymentTerms: supplierTable.paymentTerms }).from(receiptTable)
        .innerJoin(purchaseOrderTable, eq(receiptTable.orderId, purchaseOrderTable.id)).innerJoin(supplierTable, eq(purchaseOrderTable.supplierId, supplierTable.id))
        .where(isUnbilled).orderBy(asc(supplierTable.name), asc(supplierTable.id), desc(receiptTable.id))
    const suppliers = new Map<number, { id: number, name: string, paymentTerms: number | null, receipts: { id: number, orderId: number, date: string, note: string, amount: string }[] }>()
    for(const { supplierId, supplier, paymentTerms, ...receipt } of receipts){
        const found = suppliers.get(supplierId) ?? { id: supplierId, name: supplier, paymentTerms, receipts: [] }
        found.receipts.push(receipt)
        suppliers.set(supplierId, found)
    }
    return [...suppliers.values()]
})

// The keys of what this user added, so a form knows that it was saved
export const getRecentBillKeys = cache(async() => {
    const { userId } = await verifyPageAccess(billRoute)
    const bills = await db.select({ key: billTable.billKey }).from(billTable).where(eq(billTable.createdById, userId)).orderBy(desc(billTable.id)).limit(50)
    return bills.map(({ key }) => key)
})

export const getPaymentKeys = cache(async(billId: number) => {
    const { userId } = await verifyPageAccess(billRoute)
    const payments = await db.select({ key: billPaymentTable.paymentKey }).from(billPaymentTable).where(and(eq(billPaymentTable.billId, billId), eq(billPaymentTable.createdById, userId)))
    return payments.map(({ key }) => key)
})

// Everything the POS can sell, by name. Also the items without a price, so it is clear why those are missing.
export const getPosItems = cache(async() => {
    const { itemFilter } = await verifyPageAccess('/pos')
    return db.select({ id: itemTable.id, name: itemTable.name, sku: itemTable.sku, barcodes: itemBarcodes, unit: itemTable.unit, price: itemTable.price, units: sellUnits, hasStock: itemTable.hasStock, onHand, stock: stockByLocation })
        .from(itemTable).leftJoin(userTable, eq(itemTable.createdById, userTable.id))
        .where(itemFilter).orderBy(asc(itemTable.name), asc(itemTable.id))
})

const customerColumns = {
    id: customerTable.id, name: customerTable.name, phone: customerTable.phone,
    email: customerTable.email, address: customerTable.address, createdBy: userTable.name
}

// By name
export const getCustomers = cache(async() => {
    await verifyPageAccess('/customer')
    return db.select(customerColumns).from(customerTable).leftJoin(userTable, eq(customerTable.createdById, userTable.id)).orderBy(asc(customerTable.name), asc(customerTable.id))
})

export const getCustomer = cache(async(customerId: number) => {
    await verifyPageAccess('/customer')
    const [customer] = await db.select({ ...customerColumns, updatedAt: customerTable.updatedAt }).from(customerTable)
        .leftJoin(userTable, eq(customerTable.createdById, userTable.id)).where(eq(customerTable.id, customerId)).limit(1)
    return customer
})

export const getLatestCustomerId = cache(async() => {
    const { userId } = await verifyPageAccess('/customer')
    const [customer] = await db.select({ id: customerTable.id }).from(customerTable).where(eq(customerTable.createdById, userId)).orderBy(desc(customerTable.id)).limit(1)
    return customer?.id
})

// Who the POS can sell to. Only what tells them apart, because it needs no access to the page of the customers.
export const getPosCustomers = cache(async() => {
    await verifyPageAccess('/pos')
    return db.select({ id: customerTable.id, name: customerTable.name, phone: customerTable.phone }).from(customerTable).orderBy(asc(customerTable.name), asc(customerTable.id))
})

// The carts that were set aside, the oldest first. One with an item the user can't see is left out, because they couldn't sell it.
export const getHeldSales = cache(async() => {
    const { itemFilter } = await verifyPageAccess('/pos')
    return db.select({
        id: heldSaleTable.id, locationId: heldSaleTable.locationId, customerId: heldSaleTable.customerId, note: heldSaleTable.note, heldBy: userTable.name, heldAt: heldSaleTable.createdAt,
        lines: sql<HeldSale['lines']>`(select coalesce(json_agg(json_build_object('itemId', l.item_id, 'unit', l.unit, 'quantity', trim_scale(l.quantity)::text) order by l.position, l.id), '[]'::json) from ${heldSaleLineTable} l where l.held_sale_id = "held_sales"."id")`
    }).from(heldSaleTable).leftJoin(userTable, eq(heldSaleTable.createdById, userTable.id))
        .where(and(isNull(heldSaleTable.closedAt), itemFilter && sql`not exists (select 1 from ${heldSaleLineTable} l join ${itemTable} on ${itemTable.id} = l.item_id where l.held_sale_id = "held_sales"."id" and (${itemFilter}) is not true)`))
        .orderBy(asc(heldSaleTable.id))
})

// The newest sales, with the names of the items
export const getSales = cache(async(limit: number) => {
    await verifyPageAccess('/sale')
    return db.select({
        id: saleTable.id, date: saleTable.date, total: saleTable.total, customer: customerTable.name, location: locationTable.name, createdBy: userTable.name,
        // Empty for an invoice
        payment: sql<string | null>`(select string_agg(m.name, ', ' order by p.position, p.id) from ${salePaymentTable} p join ${paymentMethodTable} m on m.key = p.method where p.sale_id = "sales"."id")`,
        invoiceId: invoiceTable.id,
        items: sql<string>`(select string_agg(l.name, ', ' order by l.position, l.id) from ${saleLineTable} l where l.sale_id = "sales"."id")`,
        returnState: sql<ReturnState>`case when not exists (select 1 from ${returnTable} r where r.sale_id = "sales"."id") then 'none'
            when exists (select 1 from ${saleLineTable} l where l.sale_id = "sales"."id" and l.quantity > (select coalesce(sum(r.quantity), 0) from ${returnLineTable} r where r.sale_line_id = l.id)) then 'partial' else 'full' end`
    }).from(saleTable).innerJoin(locationTable, eq(saleTable.locationId, locationTable.id)).leftJoin(userTable, eq(saleTable.createdById, userTable.id)).leftJoin(customerTable, eq(saleTable.customerId, customerTable.id)).leftJoin(invoiceTable, eq(invoiceTable.saleId, saleTable.id)).orderBy(desc(saleTable.id)).limit(limit)
})

// What was sold, with what came back so far. Only what the sale took out of the stock can go back in.
export function selectSaleLines(tx: Transaction | typeof db, saleId: number){
    const returned = sql`(select coalesce(sum(r.quantity), 0) from ${returnLineTable} r where r.sale_line_id = "sale_lines"."id")`
    return tx.select({
        id: saleLineTable.id, itemId: saleLineTable.itemId, name: saleLineTable.name, unit: saleLineTable.unit, unitSize: sql<string>`trim_scale(${saleLineTable.unitSize})::text`, price: saleLineTable.price,
        quantity: sql<string>`trim_scale(${saleLineTable.quantity})::text`,
        returned: sql<string>`trim_scale(${returned})::text`,
        remaining: sql<string>`trim_scale(${saleLineTable.quantity} - ${returned})::text`,
        canRestock: sql<boolean>`exists (select 1 from ${stockEntryTable} e where e.sale_id = "sale_lines"."sale_id" and e.item_id = "sale_lines"."item_id")`
    }).from(saleLineTable).where(eq(saleLineTable.saleId, saleId)).orderBy(asc(saleLineTable.position), asc(saleLineTable.id))
}

// How a sale was paid, in the order of the cashier
export const selectSalePayments = (tx: Transaction | typeof db, saleId: number): Promise<PaidPart[]> => tx.select({ method: salePaymentTable.method, name: paymentMethodTable.name, amount: salePaymentTable.amount })
    .from(salePaymentTable).innerJoin(paymentMethodTable, eq(salePaymentTable.method, paymentMethodTable.key)).where(eq(salePaymentTable.saleId, saleId)).orderBy(asc(salePaymentTable.position), asc(salePaymentTable.id))

// What came back from a sale. refunded is the money the customer got, which is less than the total when an invoice wasn't paid yet.
const selectSaleReturns = (tx: Transaction | typeof db, saleId: number) => tx.select({ id: returnTable.id, date: returnTable.date, refundedBy: paymentMethodTable.name, total: returnTable.total, refunded: returnRefunded })
    .from(returnTable).innerJoin(paymentMethodTable, eq(returnTable.refundMethod, paymentMethodTable.key)).where(eq(returnTable.saleId, saleId)).orderBy(asc(returnTable.id))

// How a sale was paid so far, also when that was on its invoice. Each method once.
export async function selectPaidParts(tx: Transaction | typeof db, saleId: number): Promise<PaidPart[]> {
    const payments = await selectSalePayments(tx, saleId)
    if(payments.length > 0) return payments
    return tx.select({ method: invoicePaymentTable.method, name: paymentMethodTable.name, amount: sql<string>`sum(${invoicePaymentTable.amount})::text` }).from(invoicePaymentTable)
        .innerJoin(invoiceTable, eq(invoicePaymentTable.invoiceId, invoiceTable.id)).innerJoin(paymentMethodTable, eq(invoicePaymentTable.method, paymentMethodTable.key))
        .where(eq(invoiceTable.saleId, saleId)).groupBy(invoicePaymentTable.method, paymentMethodTable.name).orderBy(asc(sql`min(${invoicePaymentTable.id})`))
}

export const getSale = cache(async(saleId: number) => {
    await verifyPageAccess('/sale')
    const [sale] = await db.select({
        id: saleTable.id, date: saleTable.date, total: saleTable.total, taxMode: saleTable.taxMode, taxName: saleTable.taxName, taxRate: saleTable.taxRate, taxAmount: saleTable.taxAmount,
        received: saleTable.received, customer: customerTable.name, location: locationTable.name, createdBy: userTable.name, invoiceId: invoiceTable.id
    }).from(saleTable).innerJoin(locationTable, eq(saleTable.locationId, locationTable.id)).leftJoin(userTable, eq(saleTable.createdById, userTable.id)).leftJoin(customerTable, eq(saleTable.customerId, customerTable.id)).leftJoin(invoiceTable, eq(invoiceTable.saleId, saleTable.id)).where(eq(saleTable.id, saleId)).limit(1)
    if(!sale) return undefined
    const [lines, payments, returns] = await Promise.all([
        selectSaleLines(db, saleId),
        selectSalePayments(db, saleId),
        selectSaleReturns(db, saleId)
    ])
    return { ...sale, lines, payments, returns }
})

const invoiceColumns = {
    id: invoiceTable.id, saleId: invoiceTable.saleId, customer: customerTable.name, date: saleTable.date, dueDate: invoiceTable.dueDate, total: saleTable.total,
    returned: sql<string>`${invoiceReturned}::text`, paid: sql<string>`${invoicePaid}::text`, refunded: sql<string>`${invoiceRefunded}::text`, isReturned: invoiceIsReturned, location: locationTable.name, createdBy: userTable.name
}

// All that still have to be paid, by when they are due, so none of them is ever missing. After that the newest other ones, up to the limit.
export const getInvoices = cache(async(settledLimit: number) => {
    await verifyPageAccess(invoiceRoute)
    const isOpen = sql`${saleTable.total} - ${invoiceReturned} > ${invoicePaid} - ${invoiceRefunded}`
    // Both from the same moment, so a payment in between can't leave an invoice out
    return db.transaction(async (tx) => {
        const select = () => tx.select(invoiceColumns).from(invoiceTable).innerJoin(saleTable, eq(invoiceTable.saleId, saleTable.id)).innerJoin(locationTable, eq(saleTable.locationId, locationTable.id))
            .leftJoin(customerTable, eq(saleTable.customerId, customerTable.id)).leftJoin(userTable, eq(saleTable.createdById, userTable.id))
        const open = await select().where(isOpen).orderBy(asc(invoiceTable.dueDate), asc(invoiceTable.id))
        const settled = await select().where(sql`not (${isOpen})`).orderBy(desc(invoiceTable.id)).limit(settledLimit)
        return { open, settled }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
})

export const getInvoice = cache(async(invoiceId: number) => {
    await verifyPageAccess(invoiceRoute)
    // All from the same moment, so what was paid always matches the payments
    return db.transaction(async (tx) => {
        const [invoice] = await tx.select({
            ...invoiceColumns, quotationId: invoiceTable.quotationId, note: invoiceTable.note, updatedAt: invoiceTable.updatedAt, taxMode: saleTable.taxMode, taxName: saleTable.taxName, taxRate: saleTable.taxRate, taxAmount: saleTable.taxAmount,
            customerDetails: { address: customerTable.address, phone: customerTable.phone, email: customerTable.email }, locationAddress: locationTable.address
        }).from(invoiceTable).innerJoin(saleTable, eq(invoiceTable.saleId, saleTable.id)).innerJoin(locationTable, eq(saleTable.locationId, locationTable.id))
            .leftJoin(customerTable, eq(saleTable.customerId, customerTable.id)).leftJoin(userTable, eq(saleTable.createdById, userTable.id)).where(eq(invoiceTable.id, invoiceId)).limit(1)
        if(!invoice) return undefined
        const lines = await selectSaleLines(tx, invoice.saleId)
        const returns = await selectSaleReturns(tx, invoice.saleId)
        const payments = await tx.select({ id: invoicePaymentTable.id, date: invoicePaymentTable.date, amount: invoicePaymentTable.amount, method: paymentMethodTable.name, note: invoicePaymentTable.note, createdBy: userTable.name })
            .from(invoicePaymentTable).innerJoin(paymentMethodTable, eq(invoicePaymentTable.method, paymentMethodTable.key)).leftJoin(userTable, eq(invoicePaymentTable.createdById, userTable.id))
            .where(eq(invoicePaymentTable.invoiceId, invoiceId)).orderBy(asc(invoicePaymentTable.id))
        return { ...invoice, lines, returns, payments }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
})

// The items that can be quoted or invoiced: the ones the user can see, and the ones that are in the quotation already
export function quotableItem(itemFilter: SQL | undefined, quotationId: number | null){
    if(!itemFilter || quotationId === null) return itemFilter
    return or(itemFilter, inArray(itemTable.id, db.select({ id: quotationLineTable.itemId }).from(quotationLineTable).where(eq(quotationLineTable.quotationId, quotationId))))
}

// Only names and prices, so it needs no access to the pages of the customers and items
async function selectSellOptions(itemFilter: SQL | undefined){
    const [customers, items] = await Promise.all([
        db.select({ id: customerTable.id, name: customerTable.name, phone: customerTable.phone }).from(customerTable).orderBy(asc(customerTable.name), asc(customerTable.id)),
        db.select({ id: itemTable.id, name: itemTable.name, sku: itemTable.sku, barcodes: itemBarcodes, unit: itemTable.unit, price: itemTable.price, units: sellUnits }).from(itemTable).where(itemFilter).orderBy(asc(itemTable.name), asc(itemTable.id))
    ])
    return { customers, items }
}

// What an invoice can be made of, with the quotation it is made from
export const getInvoiceOptions = cache(async(quotationId: number | null) => {
    const { itemFilter } = await verifyPageAccess(invoiceRoute, 'canCreate')
    return selectSellOptions(quotableItem(itemFilter, quotationId))
})

// What a quotation can be made of, or null for a new one
export const getQuotationOptions = cache(async(quotationId: number | null) => {
    const { itemFilter } = await verifyPageAccess(quotationRoute, quotationId === null ? 'canCreate' : 'canEdit')
    return selectSellOptions(quotableItem(itemFilter, quotationId))
})

const quotationColumns = {
    id: quotationTable.id, customer: customerTable.name, date: quotationTable.date, validUntil: quotationTable.validUntil, total: quotationTable.total, invoiceId: invoiceTable.id, createdBy: userTable.name
}

// All that weren't invoiced, so none of them is ever missing. After that the newest invoiced ones, up to the limit.
export const getQuotations = cache(async(invoicedLimit: number) => {
    await verifyPageAccess(quotationRoute)
    // Both from the same moment, so invoicing one in between can't leave it out
    return db.transaction(async (tx) => {
        const select = () => tx.select(quotationColumns).from(quotationTable).innerJoin(customerTable, eq(quotationTable.customerId, customerTable.id))
            .leftJoin(invoiceTable, eq(invoiceTable.quotationId, quotationTable.id)).leftJoin(userTable, eq(quotationTable.createdById, userTable.id))
        const open = await select().where(isNull(invoiceTable.id)).orderBy(desc(quotationTable.id))
        const invoiced = await select().where(isNotNull(invoiceTable.id)).orderBy(desc(quotationTable.id)).limit(invoicedLimit)
        return { open, invoiced }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
})

export const getQuotation = cache(async(quotationId: number) => {
    await verifyPageAccess(quotationRoute)
    // From the same moment, so the total always matches the lines
    return db.transaction(async (tx) => {
        const [quotation] = await tx.select({
            ...quotationColumns, customerId: quotationTable.customerId, note: quotationTable.note, updatedAt: quotationTable.updatedAt, taxMode: quotationTable.taxMode, taxName: quotationTable.taxName, taxRate: quotationTable.taxRate, taxAmount: quotationTable.taxAmount,
            customerDetails: { address: customerTable.address, phone: customerTable.phone, email: customerTable.email }
        }).from(quotationTable).innerJoin(customerTable, eq(quotationTable.customerId, customerTable.id))
            .leftJoin(invoiceTable, eq(invoiceTable.quotationId, quotationTable.id)).leftJoin(userTable, eq(quotationTable.createdById, userTable.id)).where(eq(quotationTable.id, quotationId)).limit(1)
        if(!quotation) return undefined
        const lines = await tx.select({
            id: quotationLineTable.id, itemId: quotationLineTable.itemId, name: quotationLineTable.name, unit: quotationLineTable.unit, unitSize: sql<string>`trim_scale(${quotationLineTable.unitSize})::text`,
            price: quotationLineTable.price, quantity: sql<string>`trim_scale(${quotationLineTable.quantity})::text`
        }).from(quotationLineTable).where(eq(quotationLineTable.quotationId, quotationId)).orderBy(asc(quotationLineTable.position), asc(quotationLineTable.id))
        return { ...quotation, lines }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
})

export const getRecentQuotationKeys = cache(async() => {
    const { userId } = await verifyPageAccess(quotationRoute)
    const quotations = await db.select({ key: quotationTable.quotationKey }).from(quotationTable).where(eq(quotationTable.createdById, userId)).orderBy(desc(quotationTable.id)).limit(50)
    return quotations.map(({ key }) => key)
})

// The keys of what this user added, so a form knows that it was saved
export const getRecentInvoiceKeys = cache(async() => {
    const { userId } = await verifyPageAccess(invoiceRoute)
    const invoices = await db.select({ key: saleTable.checkoutKey }).from(invoiceTable).innerJoin(saleTable, eq(invoiceTable.saleId, saleTable.id)).where(eq(saleTable.createdById, userId)).orderBy(desc(invoiceTable.id)).limit(50)
    return invoices.map(({ key }) => key)
})

export const getInvoicePaymentKeys = cache(async(invoiceId: number) => {
    const { userId } = await verifyPageAccess(invoiceRoute)
    const payments = await db.select({ key: invoicePaymentTable.paymentKey }).from(invoicePaymentTable).where(and(eq(invoicePaymentTable.invoiceId, invoiceId), eq(invoicePaymentTable.createdById, userId)))
    return payments.map(({ key }) => key)
})

const returnColumns = {
    id: returnTable.id, saleId: returnTable.saleId, date: returnTable.date, customer: customerTable.name, location: locationTable.name,
    refundedBy: paymentMethodTable.name, total: returnTable.total, refunded: returnRefunded, note: returnTable.note, createdBy: userTable.name
}

export const getReturns = cache(async(limit: number) => {
    await verifyPageAccess(returnRoute)
    return db.select({
        ...returnColumns,
        items: sql<string>`(select string_agg(l.name, ', ' order by l.position, l.id) from ${returnLineTable} r join ${saleLineTable} l on l.id = r.sale_line_id where r.return_id = "returns"."id")`
    }).from(returnTable).innerJoin(saleTable, eq(returnTable.saleId, saleTable.id)).innerJoin(locationTable, eq(returnTable.locationId, locationTable.id)).innerJoin(paymentMethodTable, eq(returnTable.refundMethod, paymentMethodTable.key))
        .leftJoin(customerTable, eq(saleTable.customerId, customerTable.id)).leftJoin(userTable, eq(returnTable.createdById, userTable.id)).orderBy(desc(returnTable.id)).limit(limit)
})

export const getReturn = cache(async(returnId: number) => {
    await verifyPageAccess(returnRoute)
    const [found] = await db.select({ ...returnColumns, taxAmount: returnTable.taxAmount, taxMode: saleTable.taxMode, taxName: saleTable.taxName, taxRate: saleTable.taxRate })
        .from(returnTable).innerJoin(saleTable, eq(returnTable.saleId, saleTable.id)).innerJoin(locationTable, eq(returnTable.locationId, locationTable.id)).innerJoin(paymentMethodTable, eq(returnTable.refundMethod, paymentMethodTable.key))
        .leftJoin(customerTable, eq(saleTable.customerId, customerTable.id)).leftJoin(userTable, eq(returnTable.createdById, userTable.id)).where(eq(returnTable.id, returnId)).limit(1)
    if(!found) return undefined
    const lines = await db.select({
        id: saleLineTable.id, name: saleLineTable.name, unit: saleLineTable.unit, price: saleLineTable.price, quantity: sql<string>`trim_scale(${returnLineTable.quantity})::text`, amount: returnLineTable.amount, isRestocked: returnLineTable.isRestocked
    }).from(returnLineTable).innerJoin(saleLineTable, eq(returnLineTable.saleLineId, saleLineTable.id)).where(eq(returnLineTable.returnId, returnId)).orderBy(asc(saleLineTable.position), asc(saleLineTable.id))
    return { ...found, lines }
})

// A sale that something is brought back from. Without the customer, because whoever does this may not be allowed to open sales.
export const getReturnableSale = cache(async(saleId: number) => {
    await verifyPageAccess(returnRoute, 'canCreate')
    const [sale] = await db.select({ id: saleTable.id, date: saleTable.date, locationId: saleTable.locationId, taxMode: saleTable.taxMode, taxName: saleTable.taxName, taxRate: saleTable.taxRate })
        .from(saleTable).where(eq(saleTable.id, saleId)).limit(1)
    if(!sale) return undefined
    const [lines, payments, invoice] = await Promise.all([selectSaleLines(db, saleId), selectPaidParts(db, saleId), selectInvoiceOfSale(db, saleId)])
    return { ...sale, lines, payments, invoice: invoice ?? null }
})

export const getLatestReturnId = cache(async() => {
    const { userId } = await verifyPageAccess(returnRoute)
    const [latest] = await db.select({ id: returnTable.id }).from(returnTable).where(eq(returnTable.createdById, userId)).orderBy(desc(returnTable.id)).limit(1)
    return latest?.id
})

// The expenses someone can see with this access. Pass expenseId to only find that one.
export const visibleExpense = (expenseId: number | undefined, userId: number, access: PageAccess) => and(
    expenseId === undefined ? undefined : eq(expenseTable.id, expenseId),
    access.records === 'own' ? eq(expenseTable.createdById, userId) : undefined
)

const expenseColumns = {
    id: expenseTable.id, date: expenseTable.date, category: expenseCategoryTable.name, paidTo: expenseTable.paidTo, amount: expenseTable.amount, method: paymentMethodTable.name, createdBy: userTable.name
}

// The expenses the user can see, the ones that were paid last at the top
export const getExpenses = cache(async(limit: number) => {
    const { userId, access } = await verifyPageAccess(expenseRoute)
    return db.select(expenseColumns).from(expenseTable).innerJoin(expenseCategoryTable, eq(expenseTable.categoryId, expenseCategoryTable.id)).innerJoin(paymentMethodTable, eq(expenseTable.method, paymentMethodTable.key)).leftJoin(userTable, eq(expenseTable.createdById, userTable.id))
        .where(visibleExpense(undefined, userId, access)).orderBy(desc(expenseTable.date), desc(expenseTable.id)).limit(limit)
})

export const getExpense = cache(async(expenseId: number) => {
    const { userId, access } = await verifyPageAccess(expenseRoute)
    const [expense] = await db.select({ ...expenseColumns, methodKey: expenseTable.method, note: expenseTable.note, updatedAt: expenseTable.updatedAt }).from(expenseTable)
        .innerJoin(expenseCategoryTable, eq(expenseTable.categoryId, expenseCategoryTable.id)).innerJoin(paymentMethodTable, eq(expenseTable.method, paymentMethodTable.key)).leftJoin(userTable, eq(expenseTable.createdById, userTable.id))
        .where(visibleExpense(expenseId, userId, access)).limit(1)
    return expense
})

// To choose from. Everyone who can open Expenses sees the names, also without seeing all expenses.
export const getExpenseCategories = cache(async() => {
    await verifyPageAccess(expenseRoute)
    return db.select({ id: expenseCategoryTable.id, name: expenseCategoryTable.name }).from(expenseCategoryTable).orderBy(asc(sql`lower(${expenseCategoryTable.name})`))
})

// With how many expenses each one has, so only for those who can see all of them
export const getManagedCategories = cache(async() => {
    const { access } = await verifyPageAccess(expenseRoute)
    if(!canManageCategories(access)) redirect(expenseRoute)
    const categories = await db.select({ id: expenseCategoryTable.id, name: expenseCategoryTable.name, expenseCount: sql<number>`(select count(*)::int from ${expenseTable} e where e.category_id = "expense_categories"."id")` })
        .from(expenseCategoryTable).orderBy(asc(sql`lower(${expenseCategoryTable.name})`))
    return { categories, access }
})

// The keys of what this user added, so a form knows that it was saved
export const getRecentExpenseKeys = cache(async() => {
    const { userId } = await verifyPageAccess(expenseRoute)
    const expenses = await db.select({ key: expenseTable.expenseKey }).from(expenseTable).where(eq(expenseTable.createdById, userId)).orderBy(desc(expenseTable.id)).limit(50)
    return expenses.map(({ key }) => key)
})

// The shifts someone can see with this access. Pass shiftId to only find that one.
export const visibleShift = (shiftId: number | undefined, userId: number, access: PageAccess) => and(
    shiftId === undefined ? undefined : eq(shiftTable.id, shiftId),
    access.records === 'own' ? eq(shiftTable.createdById, userId) : undefined
)

// What is expected and counted is empty until the shift is closed
const shiftColumns = {
    id: shiftTable.id, cashier: userTable.name, location: locationTable.name, openedAt: shiftTable.createdAt, closedAt: shiftTable.closedAt,
    expected: shiftTable.expectedAmount, counted: shiftTable.countedAmount, difference: sql<string | null>`(${shiftTable.countedAmount} - ${shiftTable.expectedAmount})::text`
}

// The newest shifts the user can see
export const getShifts = cache(async(limit: number) => {
    const { userId, access } = await verifyPageAccess(shiftRoute)
    return db.select(shiftColumns).from(shiftTable).innerJoin(locationTable, eq(shiftTable.locationId, locationTable.id)).leftJoin(userTable, eq(shiftTable.createdById, userTable.id))
        .where(visibleShift(undefined, userId, access)).orderBy(desc(shiftTable.id)).limit(limit)
})

export const getShift = cache(async(shiftId: number) => {
    const { userId, access } = await verifyPageAccess(shiftRoute)
    const closer = alias(userTable, 'closer')
    const [shift] = await db.select({ ...shiftColumns, startingAmount: shiftTable.startingAmount, note: shiftTable.note, closedBy: closer.name, updatedAt: shiftTable.updatedAt }).from(shiftTable)
        .innerJoin(locationTable, eq(shiftTable.locationId, locationTable.id)).leftJoin(userTable, eq(shiftTable.createdById, userTable.id)).leftJoin(closer, eq(shiftTable.closedById, closer.id))
        .where(visibleShift(shiftId, userId, access)).limit(1)
    if(!shift) return undefined
    const [movements, totals] = await Promise.all([
        db.select({ id: cashMovementTable.id, amount: cashMovementTable.amount, reason: cashMovementTable.reason, createdAt: cashMovementTable.createdAt, createdBy: userTable.name }).from(cashMovementTable)
            .leftJoin(userTable, eq(cashMovementTable.createdById, userTable.id)).where(eq(cashMovementTable.shiftId, shiftId)).orderBy(asc(cashMovementTable.id)),
        // Not while it is open, because the cashier counts without knowing what it should be
        shift.closedAt ? selectShiftTotals(db, shiftId) : null
    ])
    return { ...shift, movements, totals }
})

export const getLatestShiftId = cache(async() => {
    const { userId } = await verifyPageAccess(shiftRoute)
    const [latest] = await db.select({ id: shiftTable.id }).from(shiftTable).where(eq(shiftTable.createdById, userId)).orderBy(desc(shiftTable.id)).limit(1)
    return latest?.id
})

export const getSections = cache(async() => {
    await verifySession()
    return db.select({ id: sectionTable.id, name: sectionTable.name }).from(sectionTable).orderBy(asc(sectionTable.name))
})

// Every page with the name of its section, in the order they were created
export const getPages = cache(async() => {
    await verifySession()
    return db
        .select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, type: pagetable.type, description: pagetable.description, sectionId: sectionTable.id, section: sectionTable.name })
        .from(pagetable)
        .innerJoin(sectionTable, eq(pagetable.sectionId, sectionTable.id))
        .orderBy(asc(pagetable.id))
})

// The pages the user can open, with what they can do there
export const getOpenPages = cache(async() => {
    const [pages, checkAccess] = await Promise.all([getPages(), getAccessCheck()])
    return pages.flatMap((page) => {
        const access = checkAccess(page.route)
        return access ? [{ ...page, access }] : []
    })
})

// Every section with the pages the user can open, in sidebar order
export const getPagesBySection = cache(async() => {
    await verifySession()
    const [openPages, sections, pages] = await Promise.all([
        getOpenPages(),
        db.select({ id: sectionTable.id, section: sectionTable.name }).from(sectionTable).orderBy(asc(sectionTable.position), asc(sectionTable.id)),
        db.select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, sectionId: pagetable.sectionId }).from(pagetable).orderBy(asc(pagetable.position), asc(pagetable.id))
    ])
    const openIds = new Set(openPages.map((page) => page.id))
    return sections.map((section) => ({
        ...section,
        pages: pages.filter((page) => page.sectionId === section.id && openIds.has(page.id))
    }))
})

// The pages that can be added to a role, in sidebar order
export const getPagesForRoles = cache(async() => {
    await verifySuperAdmin()
    return (await getPagesBySection()).flatMap(({ section, pages }) => pages.filter((page) => canAddToRole(page.route)).map(({ id, name, route }) => ({ id, name, route, section })))
})

// The number of columns, and the sections in order with the page each one shows. Also the ones the user can't open.
export const getDashboard = cache(async() => {
    await verifySession()
    // Both from the same moment, so a save in between can't mix old columns with new sections
    const { settings, sections } = await db.transaction(async (tx) => {
        const [settings] = await tx.select({ columns: dashboardSettingsTable.columns }).from(dashboardSettingsTable).limit(1)
        const sections = await tx.select({ figure: dashboardSectionTable.figure, title: dashboardSectionTable.title, column: dashboardSectionTable.startColumn, width: dashboardSectionTable.width, height: dashboardSectionTable.height, page: { id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, type: pagetable.type } })
            .from(dashboardSectionTable)
            .innerJoin(pagetable, eq(dashboardSectionTable.pageId, pagetable.id))
            .orderBy(asc(dashboardSectionTable.position), asc(dashboardSectionTable.id))
        return { settings, sections }
    }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
    const columns = settings?.columns ?? defaultDashboardColumns
    return {
        columns,
        sections: withColumns(sections.filter((section) => canShowOnDashboard(section.page, section.figure)), columns)
    }
})

// The query behind getFields, for actions that need it inside a transaction
export function selectFields(tx: Transaction | typeof db, pageId: number){
    return tx
        .select({ id: fieldTable.id, label: fieldTable.label, type: fieldTable.type, required: fieldTable.required, options: fieldTable.options, key: fieldTable.key })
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
