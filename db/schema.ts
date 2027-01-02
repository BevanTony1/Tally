import { sql } from 'drizzle-orm'
import { boolean, check, date, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, unique, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core'
import type { DocumentData, FieldType } from '@/app/lib/field-types'
import type { Unit } from '@/app/lib/item-options'
import type { RecordScope } from '@/app/lib/page-access'
import type { OrderStatus } from '@/app/lib/purchase-options'
import type { RoleKey } from '@/app/lib/roles'
import type { StockEntryType } from '@/app/lib/stock-options'
import type { TaxMode } from '@/app/lib/tax-options'
import type { Priority, TodoOrder, TodoStatus } from '@/app/lib/todo-options'

// When a row was created and last modified. Drizzle sets updatedAt on every update.
const timestamps = {
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}

export const roleTable = pgTable('roles', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull().unique(),
    // Only for the roles the app itself needs, see app/lib/roles.ts
    key: varchar({ length: 50 }).$type<RoleKey>().unique(),
    ...timestamps,
})

export const userTable = pgTable('users', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    password: varchar({ length: 255}).notNull(),
    // Not used anymore, roleId replaced it. Still here so versions of the app from before that keep working.
    role: varchar({ length: 50 }).notNull().default('member'),
    // Without a role, someone can only open the dashboard and their profile
    roleId: integer('role_id').references(() => roleTable.id),
    // What their todos show first
    todoOrder: varchar('todo_order', { length: 50 }).$type<TodoOrder>().notNull().default('newest'),
    // Goes up when the password changes, which ends the sessions from before
    sessionVersion: integer('session_version').notNull().default(0),
    ...timestamps,
}, (table) => [index().on(table.roleId)])

export const sectionTable = pgTable('sections', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull().unique(),
    position: integer().notNull().default(0),
    ...timestamps,
})

export const pagetable = pgTable('pages', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull().unique(),
    route: varchar({ length: 255 }).notNull().unique(),
    sectionId: integer('section_id').notNull().references(() => sectionTable.id),
    icon: varchar({ length: 50 }).notNull().default('list'),
    type: varchar({ length: 50 }).notNull().default('multiple'),
    // What it is for, shown in the knowledge base. Only for pages someone made, the app explains its own in app/lib/help-texts.ts.
    description: text().notNull().default(''),
    position: integer().notNull().default(0),
    ...timestamps,
})

// The pages a role can open, and what it can do there. Super admins can open every page without being in here.
export const rolePageTable = pgTable('role_pages', {
    roleId: integer('role_id').notNull().references(() => roleTable.id, { onDelete: 'cascade' }),
    pageId: integer('page_id').notNull().references(() => pagetable.id, { onDelete: 'cascade' }),
    records: varchar({ length: 50 }).$type<RecordScope>().notNull().default('all'),
    canCreate: boolean('can_create').notNull().default(false),
    canEdit: boolean('can_edit').notNull().default(false),
    canDelete: boolean('can_delete').notNull().default(false),
    ...timestamps,
}, (table) => [primaryKey({ columns: [table.roleId, table.pageId] }), index().on(table.pageId)])

// What users fill in on a page
export const fieldTable = pgTable('fields', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    pageId: integer('page_id').notNull().references(() => pagetable.id, { onDelete: 'cascade' }),
    label: varchar({ length: 255 }).notNull(),
    type: varchar({ length: 50 }).$type<FieldType>().notNull(),
    required: boolean().notNull().default(false),
    options: jsonb().$type<string[]>().notNull().default([]),
    // Only for the fields the app itself reads, see app/lib/tax-options.ts and app/lib/company-options.ts
    key: varchar({ length: 50 }),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.pageId, table.label), unique().on(table.pageId, table.key)])

// What users saved on a page. Single pages have at most one.
export const documentTable = pgTable('documents', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    pageId: integer('page_id').notNull().references(() => pagetable.id, { onDelete: 'cascade' }),
    data: jsonb().$type<DocumentData>().notNull(),
    ...timestamps,
}, (table) => [index().on(table.pageId)])

// What the dashboard shows, the same for everyone. Each section shows the list of a page, or one of the figures that belong to it.
export const dashboardSectionTable = pgTable('dashboard_sections', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    pageId: integer('page_id').notNull().references(() => pagetable.id, { onDelete: 'cascade' }),
    // One of the figures in dashboard-figures.ts, or empty for the list of the page
    figure: varchar({ length: 50 }).notNull().default(''),
    // Empty to use the name of the page or the figure
    title: varchar({ length: 255 }).notNull().default(''),
    // The first column it is in, counted from 1. Empty for sections from before columns could be chosen, see withColumns in dashboard-grid.ts.
    startColumn: integer('start_column'),
    // How many columns it takes up
    width: integer().notNull().default(1),
    // How many rows of the grid it takes up
    height: integer().notNull().default(2),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.pageId, table.figure)])

// There is one dashboard, so this has one row at most. Without it the defaults apply.
export const dashboardSettingsTable = pgTable('dashboard_settings', {
    id: integer().primaryKey().default(1),
    columns: integer().notNull().default(2),
    ...timestamps,
}, (table) => [check('dashboard_settings_one_row', sql`${table.id} = 1`)])

// Every user has their own list
export const todoTable = pgTable('todos', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: integer('user_id').notNull().references(() => userTable.id, { onDelete: 'cascade' }),
    subject: varchar({ length: 255 }).notNull(),
    description: text().notNull().default(''),
    status: varchar({ length: 50 }).$type<TodoStatus>().notNull().default('todo'),
    // Replaced by status. Only kept up to date for versions of the app from before that, a later migration can drop it.
    done: boolean().notNull().default(false),
    // A day without a time, like 2026-12-28
    dueDate: date('due_date', { mode: 'string' }),
    priority: varchar({ length: 50 }).$type<Priority>().notNull().default('medium'),
    ...timestamps,
}, (table) => [index().on(table.userId)])

// What is bought, stored or sold. Everyone shares these, and a role decides who sees which.
export const itemTable = pgTable('items', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    // Always in capitals
    sku: varchar({ length: 64 }).notNull().unique(),
    unit: varchar({ length: 50 }).$type<Unit>().notNull().default('piece'),
    category: varchar({ length: 255 }).notNull().default(''),
    // For one unit
    price: numeric({ precision: 12, scale: 2 }),
    // What one unit costs to buy, for what comes in from now on. What is in stock keeps its own cost, see stock_batches. Empty when nobody knows.
    cost: numeric({ precision: 12, scale: 2 }),
    // Not for services, for example
    hasStock: boolean('has_stock').notNull().default(true),
    // Less than this, in all locations together, is low stock. Empty when nobody needs to know.
    minimumStock: numeric('minimum_stock', { precision: 14, scale: 3 }),
    description: text().notNull().default(''),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.createdById)])

// The other units an item is bought or sold in, like a box of 12. Stock is kept in items.unit.
export const itemUnitTable = pgTable('item_units', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    itemId: integer('item_id').notNull().references(() => itemTable.id, { onDelete: 'cascade' }),
    unit: varchar({ length: 50 }).$type<Unit>().notNull(),
    // How many of items.unit are in one
    size: numeric({ precision: 14, scale: 3 }).notNull(),
    // For one of these. Empty when it is only for buying.
    price: numeric({ precision: 12, scale: 2 }),
    ...timestamps,
}, (table) => [unique().on(table.itemId, table.unit), check('item_units_size_check', sql`${table.size} > 0`)])

// What a scanner reads from an item, or from one of its other units. A code is never the SKU of another item either, which
// app/lib/barcodes.ts checks.
export const itemBarcodeTable = pgTable('item_barcodes', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    itemId: integer('item_id').notNull().references(() => itemTable.id, { onDelete: 'cascade' }),
    // Always in capitals, like the SKU
    code: varchar({ length: 64 }).notNull().unique(),
    // Empty for the unit of the item
    unit: varchar({ length: 50 }).$type<Unit>(),
    ...timestamps,
}, (table) => [index().on(table.itemId)])

// Who things are bought from
export const supplierTable = pgTable('suppliers', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    contactPerson: varchar('contact_person', { length: 255 }).notNull().default(''),
    phone: varchar({ length: 50 }).notNull().default(''),
    email: varchar({ length: 255 }).notNull().default(''),
    address: text().notNull().default(''),
    // How many days after the date of a bill it has to be paid, to fill in the due date. Empty without an agreement.
    paymentTerms: integer('payment_terms'),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.createdById)])

export const purchaseOrderTable = pgTable('purchase_orders', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // A supplier with orders can't be deleted
    supplierId: integer('supplier_id').notNull().references(() => supplierTable.id),
    orderDate: date('order_date', { mode: 'string' }).notNull(),
    expectedDate: date('expected_date', { mode: 'string' }),
    status: varchar({ length: 50 }).$type<OrderStatus>().notNull().default('draft'),
    notes: text().notNull().default(''),
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.supplierId), index().on(table.createdById)])

export const purchaseOrderLineTable = pgTable('purchase_order_lines', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    orderId: integer('order_id').notNull().references(() => purchaseOrderTable.id, { onDelete: 'cascade' }),
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    // Empty for the unit of the item. The quantity and the cost are in this unit, also of what is received.
    unit: varchar({ length: 50 }).$type<Unit>(),
    // How many of the unit of the item were in one at that moment
    unitSize: numeric('unit_size', { precision: 14, scale: 3 }).notNull().default('1'),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    // For one unit. Apart from items.price, which is what it is sold for.
    cost: numeric({ precision: 12, scale: 2 }).notNull(),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.orderId, table.itemId), index().on(table.itemId)])

// What arrived from a purchase order at one time. History, like the stock entries it adds.
export const receiptTable = pgTable('receipts', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    orderId: integer('order_id').notNull().references(() => purchaseOrderTable.id),
    date: date({ mode: 'string' }).notNull(),
    // Where it arrived. A location that was used can't be deleted.
    locationId: integer('location_id').notNull().references(() => locationTable.id),
    // Like the number on the delivery note
    note: varchar({ length: 255 }).notNull().default(''),
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.orderId), index().on(table.createdById), index().on(table.locationId)])

export const receiptLineTable = pgTable('receipt_lines', {
    receiptId: integer('receipt_id').notNull().references(() => receiptTable.id, { onDelete: 'cascade' }),
    orderLineId: integer('order_line_id').notNull().references(() => purchaseOrderLineTable.id),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    ...timestamps,
}, (table) => [primaryKey({ columns: [table.receiptId, table.orderLineId] }), index().on(table.orderLineId)])

// What a supplier wants to be paid for one or more deliveries. What is left and whether it is paid follow from the payments.
export const billTable = pgTable('supplier_bills', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't add two
    billKey: uuid('bill_key').notNull().unique(),
    supplierId: integer('supplier_id').notNull().references(() => supplierTable.id),
    // The number the supplier gave it, can be empty
    number: varchar({ length: 100 }).notNull().default(''),
    billDate: date('bill_date', { mode: 'string' }).notNull(),
    dueDate: date('due_date', { mode: 'string' }).notNull(),
    // What is on the bill. Can differ from what the deliveries cost, for example for shipping.
    amount: numeric({ precision: 14, scale: 2 }).notNull(),
    note: text().notNull().default(''),
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [
    // So the same bill isn't added twice
    uniqueIndex('supplier_bills_number').on(table.supplierId, sql`lower(${table.number})`).where(sql`${table.number} <> ''`),
    index().on(table.createdById)
])

// The deliveries a bill is for. Each one can be on one bill.
export const billReceiptTable = pgTable('bill_receipts', {
    receiptId: integer('receipt_id').primaryKey().references(() => receiptTable.id),
    billId: integer('bill_id').notNull().references(() => billTable.id, { onDelete: 'cascade' }),
    ...timestamps,
}, (table) => [index().on(table.billId)])

// A bill with payments can't be deleted
// How customers pay, and how suppliers and expenses are paid. The migration payment_methods adds the first ones.
export const paymentMethodTable = pgTable('payment_methods', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // What the payments have, so it never changes. The app knows cash by it, see app/lib/payment-options.ts.
    key: varchar({ length: 50 }).notNull().unique(),
    name: varchar({ length: 255 }).notNull(),
    // Whether it can be chosen for sales and returns, and for bills and expenses. What was saved with it stays.
    forSales: boolean('for_sales').notNull().default(true),
    forPurchases: boolean('for_purchases').notNull().default(true),
    // Empty for the first ones, and once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [
    // So card and Card aren't both in the list
    uniqueIndex('payment_methods_name').on(sql`lower(${table.name})`),
    index().on(table.createdById)
])

export const billPaymentTable = pgTable('bill_payments', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't pay twice
    paymentKey: uuid('payment_key').notNull().unique(),
    billId: integer('bill_id').notNull().references(() => billTable.id),
    date: date({ mode: 'string' }).notNull(),
    amount: numeric({ precision: 14, scale: 2 }).notNull(),
    method: varchar({ length: 50 }).notNull().references(() => paymentMethodTable.key),
    // Like the number of the check
    note: varchar({ length: 255 }).notNull().default(''),
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.billId), index().on(table.method), index().on(table.createdById)])

// What expenses are for, like Rent. Everyone who can open Expenses shares these. The migration add_expenses_page adds the first ones.
export const expenseCategoryTable = pgTable('expense_categories', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    ...timestamps,
}, (table) => [
    // So rent and Rent aren't both in the list
    uniqueIndex('expense_categories_name').on(sql`lower(${table.name})`)
])

// What was paid for something that isn't an item, like rent or electricity
export const expenseTable = pgTable('expenses', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't add two
    expenseKey: uuid('expense_key').notNull().unique(),
    // The day it was paid
    date: date({ mode: 'string' }).notNull(),
    // A category with expenses can't be deleted
    categoryId: integer('category_id').notNull().references(() => expenseCategoryTable.id),
    // With the tax in it
    amount: numeric({ precision: 14, scale: 2 }).notNull(),
    method: varchar({ length: 50 }).notNull().references(() => paymentMethodTable.key),
    // Like the landlord, can be empty
    paidTo: varchar('paid_to', { length: 255 }).notNull().default(''),
    note: text().notNull().default(''),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [check('expenses_amount_check', sql`${table.amount} > 0`), index().on(table.date), index().on(table.categoryId), index().on(table.method), index().on(table.createdById)])

// Where stock is, like a store or a warehouse. There is always at least one, the migration adds the first.
export const locationTable = pgTable('locations', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull().unique(),
    address: text().notNull().default(''),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.createdById)])

export const customerTable = pgTable('customers', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    phone: varchar({ length: 50 }).notNull().default(''),
    email: varchar({ length: 255 }).notNull().default(''),
    address: text().notNull().default(''),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.createdById)])

// The time a cashier works with a cash drawer, from opening it until the cash in it was counted. Opened at createdAt.
export const shiftTable = pgTable('shifts', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't open two
    shiftKey: uuid('shift_key').notNull().unique(),
    locationId: integer('location_id').notNull().references(() => locationTable.id),
    // The cash that was in the drawer already
    startingAmount: numeric('starting_amount', { precision: 14, scale: 2 }).notNull(),
    // These are empty while it is open. After closing, only the note can change.
    closedAt: timestamp('closed_at', { withTimezone: true }),
    closedById: integer('closed_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    countedAmount: numeric('counted_amount', { precision: 14, scale: 2 }),
    // What should have been in the drawer. Below zero when more was taken out than came in.
    expectedAmount: numeric('expected_amount', { precision: 30, scale: 2 }),
    note: varchar({ length: 255 }).notNull().default(''),
    // The cashier. Empty once that user was deleted.
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [
    // A cashier has one open shift at most
    uniqueIndex('shifts_one_open').on(table.createdById).where(sql`${table.closedAt} is null`),
    index().on(table.createdById), index().on(table.locationId)
])

// Cash that was put in a drawer or taken out during a shift, for something else than a sale or a refund. History, so never changed.
export const cashMovementTable = pgTable('cash_movements', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't count twice
    movementKey: uuid('movement_key').notNull().unique(),
    shiftId: integer('shift_id').notNull().references(() => shiftTable.id),
    // Below zero when it was taken out
    amount: numeric({ precision: 14, scale: 2 }).notNull(),
    reason: varchar({ length: 255 }).notNull(),
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.shiftId), index().on(table.createdById)])

// What was sold at one time. History, like the stock entries it adds.
export const saleTable = pgTable('sales', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made by the browser for each checkout, so sending the same one twice doesn't sell twice
    checkoutKey: uuid('checkout_key').notNull().unique(),
    // The day in the time zone of the cashier
    date: date({ mode: 'string' }).notNull(),
    // Where it was sold, also when nothing in it has stock
    locationId: integer('location_id').notNull().references(() => locationTable.id),
    // Empty for a walk-in. A customer with sales can't be deleted.
    customerId: integer('customer_id').references(() => customerTable.id),
    // What the customer paid, with the tax
    total: numeric({ precision: 30, scale: 2 }).notNull(),
    // The tax settings at that moment, so changing them later doesn't change this sale
    taxMode: varchar('tax_mode', { length: 50 }).$type<TaxMode>().notNull(),
    taxName: varchar('tax_name', { length: 255 }).notNull().default(''),
    // A percentage
    taxRate: numeric('tax_rate', { precision: 5, scale: 2 }).notNull().default('0'),
    taxAmount: numeric('tax_amount', { precision: 30, scale: 2 }).notNull().default('0'),
    // Not used anymore, sale_payments replaced it. Still here with what was saved before that.
    paymentMethod: varchar('payment_method', { length: 50 }),
    // Everything the customer handed over. More than the total when there was change, which is always from the cash.
    received: numeric({ precision: 30, scale: 2 }).notNull(),
    // The shift of the cashier, or empty when they had none open
    shiftId: integer('shift_id').references(() => shiftTable.id),
    // The cashier. Empty once that user was deleted.
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.createdById), index().on(table.customerId), index().on(table.locationId), index().on(table.shiftId)])

// How a sale was paid. The amounts add up to its total, so the change isn't in them.
export const salePaymentTable = pgTable('sale_payments', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    saleId: integer('sale_id').notNull().references(() => saleTable.id, { onDelete: 'cascade' }),
    // One that was used can't be deleted
    method: varchar({ length: 50 }).notNull().references(() => paymentMethodTable.key),
    // 0 when everything in the sale was free
    amount: numeric({ precision: 30, scale: 2 }).notNull(),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.saleId, table.method), index().on(table.method), check('sale_payments_amount_check', sql`${table.amount} >= 0`)])

export const saleLineTable = pgTable('sale_lines', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    saleId: integer('sale_id').notNull().references(() => saleTable.id, { onDelete: 'cascade' }),
    // An item that was sold can't be deleted
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    // These as they were at that moment
    name: varchar({ length: 255 }).notNull(),
    unit: varchar({ length: 50 }).$type<Unit>().notNull(),
    // How many of the unit of the item were in one. The quantity and the price are for the unit above, also of what is returned.
    unitSize: numeric('unit_size', { precision: 14, scale: 3 }).notNull().default('1'),
    price: numeric({ precision: 12, scale: 2 }).notNull(),
    // For one of the unit of the item. Only for what has no stock, like services. The cost of the others is in the batches they were taken from.
    cost: numeric({ precision: 12, scale: 2 }),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.saleId, table.itemId), index().on(table.itemId)])

// What a customer was offered, before they buy anything. It takes no stock and counts nowhere.
// Whether it was invoiced follows from invoices.quotation_id. It can't be changed after that.
export const quotationTable = pgTable('quotations', {
    // The number of the quotation
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't save it twice
    quotationKey: uuid('quotation_key').notNull().unique(),
    customerId: integer('customer_id').notNull().references(() => customerTable.id),
    date: date({ mode: 'string' }).notNull(),
    // The last day the prices count
    validUntil: date('valid_until', { mode: 'string' }).notNull(),
    // Printed on the quotation
    note: text().notNull().default(''),
    // With the tax. That and the tax settings are from when it was saved last.
    total: numeric({ precision: 30, scale: 2 }).notNull(),
    taxMode: varchar('tax_mode', { length: 50 }).$type<TaxMode>().notNull(),
    taxName: varchar('tax_name', { length: 255 }).notNull().default(''),
    // A percentage
    taxRate: numeric('tax_rate', { precision: 5, scale: 2 }).notNull().default('0'),
    taxAmount: numeric('tax_amount', { precision: 30, scale: 2 }).notNull().default('0'),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.customerId), index().on(table.createdById)])

export const quotationLineTable = pgTable('quotation_lines', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    quotationId: integer('quotation_id').notNull().references(() => quotationTable.id, { onDelete: 'cascade' }),
    // An item in a quotation can't be deleted
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    // These as they were when it was saved last
    name: varchar({ length: 255 }).notNull(),
    unit: varchar({ length: 50 }).$type<Unit>().notNull(),
    // How many of the unit of the item were in one
    unitSize: numeric('unit_size', { precision: 14, scale: 3 }).notNull().default('1'),
    price: numeric({ precision: 12, scale: 2 }).notNull(),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.quotationId, table.itemId), index().on(table.itemId)])

// A sale that is paid later. What was sold, the customer and the total are in the sale, which has no sale_payments then, and 0 as received.
// What is left and whether it is paid follow from the payments and the returns.
export const invoiceTable = pgTable('invoices', {
    // The number of the invoice
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    saleId: integer('sale_id').notNull().unique().references(() => saleTable.id),
    // The quotation it was made from, if there was one. Unique, so that gives one invoice at most.
    quotationId: integer('quotation_id').unique().references(() => quotationTable.id),
    dueDate: date('due_date', { mode: 'string' }).notNull(),
    // Printed on the invoice
    note: text().notNull().default(''),
    ...timestamps,
})

export const invoicePaymentTable = pgTable('invoice_payments', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't pay twice
    paymentKey: uuid('payment_key').notNull().unique(),
    invoiceId: integer('invoice_id').notNull().references(() => invoiceTable.id),
    date: date({ mode: 'string' }).notNull(),
    amount: numeric({ precision: 30, scale: 2 }).notNull(),
    method: varchar({ length: 50 }).notNull().references(() => paymentMethodTable.key),
    // Like the number of the check
    note: varchar({ length: 255 }).notNull().default(''),
    // The shift of who recorded it, or empty when they had none open
    shiftId: integer('shift_id').references(() => shiftTable.id),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [check('invoice_payments_amount_check', sql`${table.amount} > 0`), index().on(table.invoiceId), index().on(table.method), index().on(table.shiftId), index().on(table.createdById)])

// A cart of the POS that was set aside to help someone else. It never changes, so what a cashier sees of it is what they get back.
// Resuming or deleting closes it: the lines are deleted, and the location and customer emptied, so it doesn't stop those from being deleted.
// The row stays, so sending the same hold or resume twice is recognized.
export const heldSaleTable = pgTable('held_sales', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made by the browser for each hold
    holdKey: uuid('hold_key').notNull().unique(),
    // Where it can be resumed
    locationId: integer('location_id').references(() => locationTable.id),
    // Empty for a walk-in
    customerId: integer('customer_id').references(() => customerTable.id),
    // To recognize whose it is, like "Blue jacket"
    note: varchar({ length: 100 }).notNull().default(''),
    // These are empty while it is held. The key is made by the browser that resumes or deletes it.
    closedAt: timestamp('closed_at', { withTimezone: true }),
    closeKey: uuid('close_key'),
    // The cashier who held it. Empty once that user was deleted.
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [
    check('held_sales_open_location', sql`${table.closedAt} is not null or ${table.locationId} is not null`),
    index().on(table.locationId), index().on(table.customerId), index().on(table.createdById)
])

// Without prices, because the ones of the moment it is resumed count
export const heldSaleLineTable = pgTable('held_sale_lines', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    heldSaleId: integer('held_sale_id').notNull().references(() => heldSaleTable.id, { onDelete: 'cascade' }),
    // An item that is in a held sale can't be deleted
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    unit: varchar({ length: 50 }).$type<Unit>().notNull(),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.heldSaleId, table.itemId), index().on(table.itemId)])

// What a customer brought back from a sale at one time. History, like the sale, which stays as it was.
export const returnTable = pgTable('returns', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't refund twice
    returnKey: uuid('return_key').notNull().unique(),
    saleId: integer('sale_id').notNull().references(() => saleTable.id),
    // Where it was brought back, also when nothing in it goes back in stock
    locationId: integer('location_id').notNull().references(() => locationTable.id),
    // The day in the time zone of the user
    date: date({ mode: 'string' }).notNull(),
    refundMethod: varchar('refund_method', { length: 50 }).notNull().references(() => paymentMethodTable.key),
    // What everything that came back was sold for, with the tax
    total: numeric({ precision: 30, scale: 2 }).notNull(),
    // The money the customer got back. Empty when that is the whole total, which it always is for a sale without an invoice.
    // Less for an invoice that wasn't paid completely, because the rest is taken off what is left to pay. With 0 the method means nothing.
    refundAmount: numeric('refund_amount', { precision: 30, scale: 2 }),
    // The part of the total that is tax, by the tax of the sale
    taxAmount: numeric('tax_amount', { precision: 30, scale: 2 }).notNull().default('0'),
    note: varchar({ length: 255 }).notNull().default(''),
    // The shift of who recorded it, or empty when they had none open at this location
    shiftId: integer('shift_id').references(() => shiftTable.id),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.saleId), index().on(table.locationId), index().on(table.refundMethod), index().on(table.createdById), index().on(table.shiftId)])

export const returnLineTable = pgTable('return_lines', {
    returnId: integer('return_id').notNull().references(() => returnTable.id, { onDelete: 'cascade' }),
    saleLineId: integer('sale_line_id').notNull().references(() => saleLineTable.id),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    // At the price of the sale, without tax that was added on top
    amount: numeric({ precision: 30, scale: 2 }).notNull(),
    // False when it was damaged, or never had stock
    isRestocked: boolean('is_restocked').notNull(),
    ...timestamps,
}, (table) => [primaryKey({ columns: [table.returnId, table.saleLineId] }), index().on(table.saleLineId)])

// Stock that was moved from one location to another
export const transferTable = pgTable('transfers', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    fromId: integer('from_id').notNull().references(() => locationTable.id),
    toId: integer('to_id').notNull().references(() => locationTable.id),
    date: date({ mode: 'string' }).notNull(),
    note: varchar({ length: 255 }).notNull().default(''),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.fromId), index().on(table.toId), index().on(table.createdById)])

export const transferLineTable = pgTable('transfer_lines', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    transferId: integer('transfer_id').notNull().references(() => transferTable.id),
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.transferId, table.itemId), index().on(table.itemId)])

// Compares what is on the shelf with what the app says, at one location. Finishing it corrects the stock.
export const stockCountTable = pgTable('stock_counts', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Made with each form, so sending the same one twice doesn't start two
    countKey: uuid('count_key').notNull().unique(),
    locationId: integer('location_id').notNull().references(() => locationTable.id),
    // What was chosen to count. Empty for all items, and '' for the ones without a category.
    category: varchar({ length: 255 }),
    note: varchar({ length: 255 }).notNull().default(''),
    // Empty while it is open. After finishing, nothing can change.
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    // These are empty once that user was deleted
    finishedById: integer('finished_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.locationId), index().on(table.createdById)])

// One for each item that is in the count, made when it starts
export const stockCountLineTable = pgTable('stock_count_lines', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    countId: integer('count_id').notNull().references(() => stockCountTable.id, { onDelete: 'cascade' }),
    // Deleting an item takes it out of its counts, also finished ones. That is only possible when its stock never changed, so no correction is lost.
    itemId: integer('item_id').notNull().references(() => itemTable.id, { onDelete: 'cascade' }),
    // These are empty until it was counted
    counted: numeric({ precision: 14, scale: 3 }),
    // What the app said at the moment it was counted. What is sold or received later doesn't change it.
    expected: numeric({ precision: 20, scale: 3 }),
    // Also empty once that user was deleted
    countedById: integer('counted_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [unique().on(table.countId, table.itemId), index().on(table.itemId)])

// Every change in stock. What is on hand is the sum of these, so they are never edited or deleted.
export const stockEntryTable = pgTable('stock_entries', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // An item with entries can't be deleted
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    // Never below zero in total, for each location
    locationId: integer('location_id').notNull().references(() => locationTable.id),
    type: varchar({ length: 50 }).$type<StockEntryType>().notNull(),
    // Below zero when stock goes out
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    // The day it happened, like 2026-12-29
    date: date({ mode: 'string' }).notNull(),
    reason: varchar({ length: 255 }).notNull().default(''),
    // Only when it came in with a receipt
    receiptId: integer('receipt_id').references(() => receiptTable.id),
    // Only when it went out with a sale
    saleId: integer('sale_id').references(() => saleTable.id),
    // Only when it came back from a customer
    returnId: integer('return_id').references(() => returnTable.id),
    // Only when it was moved. One entry takes it out and another one puts it in the other location.
    transferId: integer('transfer_id').references(() => transferTable.id),
    // Only when it corrects a difference that was counted
    countId: integer('count_id').references(() => stockCountTable.id),
    // Empty once that user was deleted
    createdById: integer('created_by_id').references(() => userTable.id, { onDelete: 'set null' }),
    ...timestamps,
}, (table) => [index().on(table.itemId), index().on(table.createdById), index().on(table.receiptId), index().on(table.saleId), index().on(table.locationId), index().on(table.transferId), index().on(table.returnId), index().on(table.countId)])

// What came in at one time, at one cost. Stock goes out first in, first out, so every batch is followed until it is gone.
export const stockBatchTable = pgTable('stock_batches', {
    // The entry that brought it in. Moving or returning stock makes no new batch, it stays the same one.
    entryId: integer('entry_id').primaryKey().references(() => stockEntryTable.id, { onDelete: 'cascade' }),
    // The same as of the entry
    itemId: integer('item_id').notNull().references(() => itemTable.id),
    // For one unit. Empty when nobody knows. Correcting it also corrects what was sold from it.
    // With more decimals than a price, because a box of 12 for 100.00 is 8.333333 each.
    cost: numeric({ precision: 20, scale: 6 }),
    ...timestamps,
}, (table) => [index().on(table.itemId)])

// How much an entry put in a batch or took out of it. For each entry these add up to its quantity, and what is left of a batch is the sum of them.
export const stockBatchLineTable = pgTable('stock_batch_lines', {
    entryId: integer('entry_id').notNull().references(() => stockEntryTable.id, { onDelete: 'cascade' }),
    batchId: integer('batch_id').notNull().references(() => stockBatchTable.entryId, { onDelete: 'cascade' }),
    // Below zero when it was taken out
    quantity: numeric({ precision: 14, scale: 3 }).notNull(),
    ...timestamps,
}, (table) => [primaryKey({ columns: [table.entryId, table.batchId] }), index().on(table.batchId)])
