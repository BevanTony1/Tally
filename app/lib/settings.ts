import 'server-only'
import { and, asc, eq, isNotNull } from 'drizzle-orm'
import { documentTable, fieldTable, pagetable } from '@/db/schema'
import type { db } from '@/db/index'
import type { Transaction } from './dal'
import type { DocumentData, Field } from './field-types'

// Settings the app reads are single pages. Their fields have a key, because the label can change.

// The value of a field the app reads, or undefined when it isn't there
export function readField(fields: Pick<Field, 'id' | 'key'>[], data: DocumentData, key: string){
    const field = fields.find((field) => field.key === key)
    return field && { id: field.id, value: data[field.id] ?? null }
}

// Reads what was saved on the page at a route, or null when it wasn't filled in yet
export async function selectSettings(tx: Transaction | typeof db, route: string){
    const fields = await tx.select({ id: fieldTable.id, key: fieldTable.key }).from(fieldTable).innerJoin(pagetable, eq(fieldTable.pageId, pagetable.id))
        .where(and(eq(pagetable.route, route), isNotNull(fieldTable.key)))
    const [document] = await tx.select({ data: documentTable.data }).from(documentTable).innerJoin(pagetable, eq(documentTable.pageId, pagetable.id))
        .where(eq(pagetable.route, route)).orderBy(asc(documentTable.id)).limit(1)
    return document ? (key: string) => readField(fields, document.data, key)?.value ?? null : null
}
