import 'server-only'
import { getDocuments, getFields, getItems, getLowStock, getOpenPurchaseOrders, getPageAccess, getTodos } from './dal'
import type { SectionData } from './dashboard-grid'
import { formatValue } from './field-types'
import { priorities, priorityNames, todoStatuses } from './todo-options'

// A section is a preview, the page itself shows every field
const columnLimit = 4
// The entries scroll inside the section, so this doesn't depend on its height
const rowLimit = 50

// The newest entries of a page, the newest or lowest items the user can see, or the user's own todos.
// Null for a figure that comes from a report. The browser loads those itself, because only that knows what day it is for the user.
export async function getSectionData(page: { id: number, route: string }, figure: string): Promise<SectionData | null> {
    if(figure === 'open_orders'){
        const { orders, orderCount, amount } = await getOpenPurchaseOrders(rowLimit)
        return {
            totals: [{ label: 'Open orders', value: String(orderCount) }, { label: 'Still to come', value: amount, isAmount: true }],
            columns: [{ key: 'order', label: 'Order' }, { key: 'supplier', label: 'Supplier' }, { key: 'expected', label: 'Expected', isDeadline: true }, { key: 'amount', label: 'Still to come', isNumber: true, isAmount: true }],
            rows: orders.map((order) => ({ id: order.id, cells: [`#${order.id}`, order.supplier, order.expectedDate ?? '', order.amount] })),
            hasMore: orderCount > orders.length,
            emptyMessage: 'No open purchase orders.'
        }
    }
    if(figure !== '') return null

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
