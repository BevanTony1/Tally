import 'server-only'
import { getBillsToPay, getDocuments, getFields, getItems, getLowStock, getOpenPurchaseOrders, getPageAccess, getTodos, getWaitingPurchaseOrders } from './dal'
import type { SectionData } from './dashboard-grid'
import { formatValue } from './field-types'
import { priorities, priorityNames, todoStatuses } from './todo-options'

// A section is a preview, the page itself shows every field
const columnLimit = 4
// The entries scroll inside the section, so this doesn't depend on its height
const rowLimit = 50

// For the figure with the open purchase orders
export async function getOpenOrders(): Promise<SectionData> {
    const { orders, orderCount, amount } = await getOpenPurchaseOrders(rowLimit)
    return {
        totals: [{ label: 'Open orders', value: String(orderCount) }, { label: 'Still to come', value: amount, isAmount: true }],
        columns: [{ key: 'order', label: 'Order' }, { key: 'supplier', label: 'Supplier' }, { key: 'expected', label: 'Expected', isDeadline: true }, { key: 'amount', label: 'Still to come', isNumber: true, isAmount: true }],
        rows: orders.map((order) => ({ id: order.id, cells: [`#${order.id}`, order.supplier, order.expectedDate ?? '', order.amount] })),
        hasMore: orderCount > orders.length,
        emptyMessage: 'No open purchase orders.'
    }
}

// For the figure with the purchase orders that wait for approval
export async function getOrdersToApprove(): Promise<SectionData> {
    const { orders, orderCount, amount } = await getWaitingPurchaseOrders(rowLimit)
    return {
        totals: [{ label: 'Waiting', value: String(orderCount) }, { label: 'Total', value: amount, isAmount: true }],
        columns: [{ key: 'order', label: 'Order' }, { key: 'supplier', label: 'Supplier' }, { key: 'createdBy', label: 'Added by' }, { key: 'total', label: 'Total', isNumber: true, isAmount: true }],
        rows: orders.map((order) => ({ id: order.id, cells: [`#${order.id}`, order.supplier, order.createdBy ?? '', order.total] })),
        hasMore: orderCount > orders.length,
        emptyMessage: 'No orders are waiting for approval.'
    }
}

// For the figure with the bills of suppliers. today is the day of the user, for what is overdue.
export async function getBillsToPaySection(today: string): Promise<SectionData> {
    const { bills, billCount, total, overdue } = await getBillsToPay(today, rowLimit)
    return {
        totals: [{ label: 'To pay', value: total, isAmount: true }, { label: 'Overdue', value: overdue, isAmount: true }],
        columns: [{ key: 'bill', label: 'Bill' }, { key: 'supplier', label: 'Supplier' }, { key: 'due', label: 'Due', isDeadline: true }, { key: 'left', label: 'Left to pay', isNumber: true, isAmount: true }],
        rows: bills.map((bill) => ({ id: bill.id, cells: [`#${bill.id}`, bill.supplier, bill.dueDate, bill.left] })),
        hasMore: billCount > bills.length,
        emptyMessage: 'No bills to pay.'
    }
}

// The newest entries of a page, the newest or lowest items the user can see, or the user's own todos. Only for a page the user can open, because the entries of a list don't check that.
export async function getSectionData(page: { id: number, route: string }): Promise<SectionData> {
    // One more than is shown tells whether there are more
    if(page.route === '/todo'){
        const todos = await getTodos(rowLimit + 1)
        return {
            columns: [{ key: 'subject', label: 'Subject' }, { key: 'due', label: 'Due' }, { key: 'priority', label: 'Priority', order: priorityNames.map((name) => priorities[name].label) }, { key: 'description', label: 'Description' }],
            rows: todos.slice(0, rowLimit).map((todo) => ({ id: todo.id, cells: [todo.subject, todo.dueDate ?? '', priorities[todo.priority].label, todo.description], closedAs: todoStatuses[todo.status].isClosed ? todoStatuses[todo.status].label : undefined })),
            hasMore: todos.length > rowLimit,
            emptyMessage: 'No todos yet.'
        }
    }

    if(page.route === '/item'){
        const items = await getItems(rowLimit + 1)
        return {
            columns: [{ key: 'name', label: 'Name' }, { key: 'sku', label: 'SKU' }, { key: 'category', label: 'Category' }, { key: 'price', label: 'Price', isNumber: true, isAmount: true }],
            rows: items.slice(0, rowLimit).map((item) => ({ id: item.id, cells: [item.name, item.sku, item.category, item.price ?? ''] })),
            hasMore: items.length > rowLimit,
            emptyMessage: 'No items yet.'
        }
    }

    if(page.route === '/low-stock'){
        const [items, itemAccess] = await Promise.all([getLowStock(rowLimit + 1), getPageAccess('/item')])
        return {
            columns: [{ key: 'name', label: 'Name' }, { key: 'onHand', label: 'On hand', isNumber: true }, { key: 'minimum', label: 'Minimum', isNumber: true }, { key: 'onOrder', label: 'On order', isNumber: true }],
            rows: items.slice(0, rowLimit).map((item) => ({ id: item.id, cells: [item.name, item.onHand, item.minimumStock, item.onOrder] })),
            hasMore: items.length > rowLimit,
            emptyMessage: 'Nothing is below its minimum stock.',
            rowRoute: itemAccess ? '/item' : null
        }
    }

    const [fields, documents] = await Promise.all([getFields(page.id), getDocuments(page.id, rowLimit + 1)])
    const columns = fields.slice(0, columnLimit)
    return {
        columns: columns.map((field) => ({ key: String(field.id), label: field.label, isNumber: field.type === 'number' })),
        rows: documents.slice(0, rowLimit).map((document) => ({ id: document.id, cells: columns.map((field) => formatValue(field, document.data[field.id])) })),
        hasMore: documents.length > rowLimit,
        emptyMessage: 'No entries yet.'
    }
}
