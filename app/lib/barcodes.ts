import 'server-only'
import { and, inArray, ne, sql } from 'drizzle-orm'
import { itemBarcodeTable, itemTable } from '@/db/schema'
import type { ItemBarcode } from './barcode-options'
import type { db } from '@/db/index'
import type { Transaction } from './dal'

// The barcodes of an item, in the order they were filled in. Only in a query that has the items table.
export const itemBarcodes = sql<ItemBarcode[]>`(select coalesce(json_agg(json_build_object('code', b.code, 'unit', b.unit) order by b.id), '[]'::json) from ${itemBarcodeTable} b where b.item_id = "items"."id")`

// SKUs and barcodes are in two tables, so the database can't keep them apart. Everything that saves one waits here for the others.
// Call this before locking anything else, so two of them can't wait for each other forever.
export const lockCodes = (tx: Transaction) => tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('item-codes', 0))`)

// Which of these are a barcode of an item, leaving out the item itself
export async function findUsedBarcodes(tx: Transaction | typeof db, codes: string[], itemId: number | null){
    if(codes.length === 0) return []
    const rows = await tx.select({ code: itemBarcodeTable.code }).from(itemBarcodeTable).where(and(inArray(itemBarcodeTable.code, codes), itemId === null ? undefined : ne(itemBarcodeTable.itemId, itemId)))
    return rows.map(({ code }) => code)
}

// The same for SKUs
export async function findUsedSkus(tx: Transaction | typeof db, codes: string[], itemId: number | null){
    if(codes.length === 0) return []
    const rows = await tx.select({ sku: itemTable.sku }).from(itemTable).where(and(inArray(itemTable.sku, codes), itemId === null ? undefined : ne(itemTable.id, itemId)))
    return rows.map(({ sku }) => sku)
}
