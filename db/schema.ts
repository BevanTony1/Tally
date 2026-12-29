import { sql } from 'drizzle-orm'
import { boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, unique, varchar } from 'drizzle-orm/pg-core'
import type { DocumentData, FieldType } from '@/app/lib/field-types'
import type { Role } from '@/app/lib/roles'
import type { Priority, TodoOrder } from '@/app/lib/todo-options'

// When a row was created and last modified. Drizzle sets updatedAt on every update.
const timestamps = {
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}

export const userTable = pgTable('users', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    password: varchar({ length: 255}).notNull(),
    role: varchar({ length: 50 }).$type<Role>().notNull().default('member'),
    // What their todos show first
    todoOrder: varchar('todo_order', { length: 50 }).$type<TodoOrder>().notNull().default('newest'),
    // Goes up when the password changes, which ends the sessions from before
    sessionVersion: integer('session_version').notNull().default(0),
    ...timestamps,
})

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
    position: integer().notNull().default(0),
    ...timestamps,
})

// What users fill in on a page
export const fieldTable = pgTable('fields', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    pageId: integer('page_id').notNull().references(() => pagetable.id, { onDelete: 'cascade' }),
    label: varchar({ length: 255 }).notNull(),
    type: varchar({ length: 50 }).$type<FieldType>().notNull(),
    required: boolean().notNull().default(false),
    options: jsonb().$type<string[]>().notNull().default([]),
    position: integer().notNull().default(0),
    ...timestamps,
}, (table) => [unique().on(table.pageId, table.label)])

// What users saved on a page. Single pages have at most one.
export const documentTable = pgTable('documents', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    pageId: integer('page_id').notNull().references(() => pagetable.id, { onDelete: 'cascade' }),
    data: jsonb().$type<DocumentData>().notNull(),
    ...timestamps,
}, (table) => [index().on(table.pageId)])

// What the dashboard shows, the same for everyone. Each section shows one page.
export const dashboardSectionTable = pgTable('dashboard_sections', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    pageId: integer('page_id').notNull().unique().references(() => pagetable.id, { onDelete: 'cascade' }),
    // Empty to use the name of the page
    title: varchar({ length: 255 }).notNull().default(''),
    // How many columns it takes up
    width: integer().notNull().default(1),
    // How many rows of the grid it takes up
    height: integer().notNull().default(2),
    position: integer().notNull().default(0),
    ...timestamps,
})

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
    done: boolean().notNull().default(false),
    // A day without a time, like 2026-12-28
    dueDate: date('due_date', { mode: 'string' }),
    priority: varchar({ length: 50 }).$type<Priority>().notNull().default('medium'),
    ...timestamps,
}, (table) => [index().on(table.userId)])
