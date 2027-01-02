import 'server-only'
import { db } from '@/db/index'
import { selectNeedsShift, selectTax } from './accounting'
import { billRoute } from './bill-options'
import { canManageCategories, expenseRoute } from './expense-options'
import { hasSeveralLocations } from './location-options'
import { getBills, getCount, getCounts, getCustomers, getDashboard, getDocuments, getExpenseCategories, getExpenses, getFields, getHeldSales, getInvoices, getItems, getLocationOptions, getLocations, getLowStock, getMarginTax, getOpenPages, getPageAccess, getPages, getPaymentMethods, getPosCustomers, getPosItems, verifyPageAccess, getSections, getPurchaseOrders, getQuotations, getReceipts, getReturns, getSales, getShifts, getStockEntries, getSuppliers, getTodoOrder, getTodos, getTransfers, getUnbilledCount, getUserData, verifySession } from './dal'
import { getSectionData } from './dashboard-data'
import type { getHelp } from './help'
import type { HeldSale } from './held-sale-options'
import { canShowOnDashboard, isListPage } from './page-routes'
import { selectPaymentOptions } from './payment-methods'
import { paymentMethodRoute } from './payment-options'
import { parseReportQuery } from './report-options'
import { getReport, type getReportOptions } from './reports'
import { shiftRoute } from './shift-options'
import { selectOpenShift } from './shifts'

// What the list screens show. The browser gets it as JSON from app/api/lists, so there are no dates in here.

const entryLimit = 100
// For history that keeps growing
const historyLimit = 500

export async function getDashboardList(){
    const [user, { columns, sections }, pages, managesPages] = await Promise.all([getUserData(), getDashboard(), getOpenPages(), getPageAccess('/page')])
    const openIds = new Set(pages.map((page) => page.id))
    return {
        userName: user.name,
        canEdit: managesPages !== null,
        columns,
        // Without what they show. Each one loads that by itself, so a slow one doesn't hold up the others.
        sections: sections.filter(({ page }) => openIds.has(page.id)).map(({ figure, title, column, width, height, page }) => ({
            figure, title, column, width, height,
            page: { id: page.id, name: page.name, route: page.route }
        }))
    }
}

// The list of a page in a section of the dashboard, or in the preview of one. Undefined when the user can't open the page.
export async function getDashboardSection(pageId: number){
    const page = (await getOpenPages()).find((page) => page.id === pageId)
    return page && canShowOnDashboard(page, '') ? getSectionData(page) : undefined
}

export async function getTodoList(){
    const [todos, order, { userId }] = await Promise.all([getTodos(), getTodoOrder(), verifySession()])
    return {
        todos: todos.map(({ id, subject, description, status, dueDate, priority }) => ({ id, subject, description, status, dueDate, priority })),
        order,
        userId
    }
}

export async function getItemList(){
    const [items, access, marginTax, { userId }] = await Promise.all([getItems(), getPageAccess('/item'), getMarginTax(), verifySession()])
    return { userId, items, marginTax, canCreate: access?.canCreate ?? false, canEdit: access?.canEdit ?? false }
}

export async function getLowStockList(){
    const [items, itemAccess] = await Promise.all([getLowStock(), getPageAccess('/item')])
    return { items, canOpenItems: itemAccess !== null }
}

export async function getReportList(params: URLSearchParams){
    // The dashboard only needs a few rows. Anything else that is typed in the address counts as not chosen.
    const rows = Number(/^[1-9]\d{0,2}$/.exec(params.get('rows') ?? '')?.[0] ?? historyLimit)
    // The screen shows the previous report until this one is here, so it has to know which one it has
    return { ...await getReport(parseReportQuery(params), Math.min(rows, historyLimit)), query: params.toString() }
}

// Whether the lists need a column for it
const getShowLocation = async() => hasSeveralLocations(await getLocationOptions())

export async function getLocationList(){
    const [locations, access] = await Promise.all([getLocations(), getPageAccess('/location')])
    return { locations, canEdit: access?.canEdit ?? false }
}

export async function getPaymentMethodList(){
    const [methods, access] = await Promise.all([getPaymentMethods(), getPageAccess(paymentMethodRoute)])
    return { methods, canEdit: access?.canEdit ?? false }
}

export async function getTransferList(){
    const transfers = await getTransfers(historyLimit + 1)
    return { transfers: transfers.slice(0, historyLimit), hasOlder: transfers.length > historyLimit }
}

export async function getStockList(){
    // One more than fits tells whether there are older ones
    const [entries, showLocation, { userId }] = await Promise.all([getStockEntries(historyLimit + 1), getShowLocation(), verifySession()])
    return { userId, entries: entries.slice(0, historyLimit), hasOlder: entries.length > historyLimit, showLocation }
}

export async function getSupplierList(){
    const [suppliers, access] = await Promise.all([getSuppliers(), getPageAccess('/supplier')])
    return { suppliers, canEdit: access?.canEdit ?? false }
}

export async function getPurchaseList(){
    const [orders, { userId }] = await Promise.all([getPurchaseOrders(historyLimit + 1), verifySession()])
    return { userId, orders: orders.slice(0, historyLimit), hasOlder: orders.length > historyLimit }
}

export async function getReceiptList(){
    const [receipts, showLocation] = await Promise.all([getReceipts(historyLimit + 1), getShowLocation()])
    return { receipts: receipts.slice(0, historyLimit), hasOlder: receipts.length > historyLimit, showLocation }
}

export async function getBillList(){
    const [{ open, paid }, unbilledCount, access, { userId }] = await Promise.all([getBills(historyLimit + 1), getUnbilledCount(), getPageAccess(billRoute), verifySession()])
    return { userId, bills: [...open, ...paid.slice(0, historyLimit)], hasMore: paid.length > historyLimit, unbilledCount, canCreate: access?.canCreate ?? false }
}

export async function getExpenseList(){
    const [expenses, categories, access, { userId }] = await Promise.all([getExpenses(historyLimit + 1), getExpenseCategories(), getPageAccess(expenseRoute), verifySession()])
    return { userId, expenses: expenses.slice(0, historyLimit), hasOlder: expenses.length > historyLimit, categories: categories.map(({ name }) => name), canManage: access !== null && canManageCategories(access) }
}

export async function getCustomerList(){
    const [customers, access] = await Promise.all([getCustomers(), getPageAccess('/customer')])
    return { customers, canEdit: access?.canEdit ?? false }
}

export async function getPosList(){
    // The access check comes first
    const { userId } = await verifyPageAccess('/pos')
    const items = await getPosItems()
    const [customers, locations, tax, sales, customerAccess, shift, needsShift, shiftAccess, heldSales, paymentMethods] = await Promise.all([
        getPosCustomers(), getLocationOptions(), selectTax(db), getPageAccess('/sale'), getPageAccess('/customer'), selectOpenShift(db, userId), selectNeedsShift(db), getPageAccess(shiftRoute), getHeldSales(), selectPaymentOptions(db, 'forSales')
    ])
    return {
        items, customers, locations, tax, paymentMethods, userId, canOpenSales: sales !== null, canAddCustomer: customerAccess?.canCreate ?? false,
        shift: shift ? { id: shift.id, locationId: shift.locationId, openedAt: shift.openedAt.toISOString() } : null, needsShift, canUseShifts: shiftAccess?.canCreate ?? false,
        heldSales: heldSales.map(({ heldAt, ...sale }): HeldSale => ({ ...sale, heldAt: heldAt.toISOString() }))
    }
}

export async function getSaleList(){
    const [sales, showLocation] = await Promise.all([getSales(historyLimit + 1), getShowLocation()])
    return { sales: sales.slice(0, historyLimit), hasOlder: sales.length > historyLimit, showLocation }
}

export async function getInvoiceList(){
    const [{ open, settled }, showLocation, { userId }] = await Promise.all([getInvoices(historyLimit + 1), getShowLocation(), verifySession()])
    return { userId, invoices: [...open, ...settled.slice(0, historyLimit)], hasMore: settled.length > historyLimit, showLocation }
}

export async function getQuotationList(){
    const [{ open, invoiced }, { userId }] = await Promise.all([getQuotations(historyLimit + 1), verifySession()])
    return { userId, quotations: [...open, ...invoiced.slice(0, historyLimit)], hasMore: invoiced.length > historyLimit }
}

export async function getReturnList(){
    const [returns, showLocation] = await Promise.all([getReturns(historyLimit + 1), getShowLocation()])
    return { returns: returns.slice(0, historyLimit), hasOlder: returns.length > historyLimit, showLocation }
}

export async function getCountList(){
    const [counts, showLocation] = await Promise.all([getCounts(historyLimit + 1), getShowLocation()])
    return {
        counts: counts.slice(0, historyLimit).map(({ startedAt, finishedAt, ...count }) => ({ ...count, startedAt: startedAt.toISOString(), isFinished: finishedAt !== null })),
        hasOlder: counts.length > historyLimit,
        showLocation
    }
}

// One stock count, for the screen where it is filled in
export async function getCountSheet(countId: number){
    const [count, showLocation, { userId }] = await Promise.all([getCount(countId), getShowLocation(), verifySession()])
    return count && { ...count, userId, startedAt: count.startedAt.toISOString(), finishedAt: count.finishedAt?.toISOString() ?? null, showLocation }
}

export async function getShiftList(){
    const [shifts, showLocation] = await Promise.all([getShifts(historyLimit + 1), getShowLocation()])
    return {
        shifts: shifts.slice(0, historyLimit).map(({ openedAt, closedAt, ...shift }) => ({ ...shift, openedAt: openedAt.toISOString(), closedAt: closedAt?.toISOString() ?? null })),
        hasOlder: shifts.length > historyLimit,
        showLocation
    }
}

export async function getPageList(){
    const [pages, sections, { userId }] = await Promise.all([getPages(), getSections(), verifySession()])
    return { userId, pages, sections }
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
export type HelpData = Awaited<ReturnType<typeof getHelp>>
export type TodoListData = Awaited<ReturnType<typeof getTodoList>>
export type ItemListData = Awaited<ReturnType<typeof getItemList>>
export type LowStockListData = Awaited<ReturnType<typeof getLowStockList>>
export type ReportListData = Awaited<ReturnType<typeof getReportList>>
export type ReportOptionsData = Awaited<ReturnType<typeof getReportOptions>>
export type StockListData = Awaited<ReturnType<typeof getStockList>>
export type LocationListData = Awaited<ReturnType<typeof getLocationList>>
export type PaymentMethodListData = Awaited<ReturnType<typeof getPaymentMethodList>>
export type TransferListData = Awaited<ReturnType<typeof getTransferList>>
export type SupplierListData = Awaited<ReturnType<typeof getSupplierList>>
export type PurchaseListData = Awaited<ReturnType<typeof getPurchaseList>>
export type ReceiptListData = Awaited<ReturnType<typeof getReceiptList>>
export type BillListData = Awaited<ReturnType<typeof getBillList>>
export type ExpenseListData = Awaited<ReturnType<typeof getExpenseList>>
export type CustomerListData = Awaited<ReturnType<typeof getCustomerList>>
export type PosListData = Awaited<ReturnType<typeof getPosList>>
export type SaleListData = Awaited<ReturnType<typeof getSaleList>>
export type InvoiceListData = Awaited<ReturnType<typeof getInvoiceList>>
export type QuotationListData = Awaited<ReturnType<typeof getQuotationList>>
export type ReturnListData = Awaited<ReturnType<typeof getReturnList>>
export type CountListData = Awaited<ReturnType<typeof getCountList>>
export type CountSheetData = NonNullable<Awaited<ReturnType<typeof getCountSheet>>>
export type ShiftListData = Awaited<ReturnType<typeof getShiftList>>
export type PageListData = Awaited<ReturnType<typeof getPageList>>
export type EntryListData = Awaited<ReturnType<typeof getEntryList>>
