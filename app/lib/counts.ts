import 'server-only'
import { sql } from 'drizzle-orm'
import { itemTable, stockCountLineTable, userTable } from '@/db/schema'

// One item of a stock count. Join the item, and the user who counted it.
export const countLineColumns = {
    id: stockCountLineTable.id, item: itemTable.name, sku: itemTable.sku, unit: itemTable.unit,
    counted: sql<string | null>`trim_scale(${stockCountLineTable.counted})::text`,
    // Empty until it is counted, so nobody just copies it
    expected: sql<string | null>`trim_scale(${stockCountLineTable.expected})::text`,
    difference: sql<string | null>`trim_scale(${stockCountLineTable.counted} - ${stockCountLineTable.expected})::text`,
    countedBy: userTable.name,
    // Another one after every save, also when the same quantity was counted again
    version: sql<string>`extract(epoch from ${stockCountLineTable.updatedAt})::text`
}

export type CountLine = { id: number, item: string, sku: string, unit: typeof itemTable.$inferSelect.unit, counted: string | null, expected: string | null, difference: string | null, countedBy: string | null, version: string }
