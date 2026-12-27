import { boolean, index, integer, jsonb, pgTable, text, timestamp, unique, varchar } from 'drizzle-orm/pg-core'
import type { DocumentData, FieldType } from '@/app/lib/field-types'
import type { Role } from '@/app/lib/roles'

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

// Every user has their own list
export const todoTable = pgTable('todos', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: integer('user_id').notNull().references(() => userTable.id, { onDelete: 'cascade' }),
    subject: varchar({ length: 255 }).notNull(),
    description: text().notNull().default(''),
    done: boolean().notNull().default(false),
    ...timestamps,
}, (table) => [index().on(table.userId)])
