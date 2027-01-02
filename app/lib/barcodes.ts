import 'server-only'
import { and, eq, inArray, ne, sql } from 'drizzle-orm'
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

// Which of these new SKUs are a barcode of an item with another SKU. An item can have its own SKU as a barcode, and then the SKU
// is just taken. In one query, so an item that is saved meanwhile is seen with both or not at all.
export async function findSkuClashes(tx: Transaction | typeof db, skus: string[]){
    if(skus.length === 0) return []
    const rows = await tx.select({ code: itemBarcodeTable.code }).from(itemBarcodeTable).innerJoin(itemTable, eq(itemBarcodeTable.itemId, itemTable.id)).where(and(inArray(itemBarcodeTable.code, skus), ne(itemTable.sku, itemBarcodeTable.code)))
    return rows.map(({ code }) => code)
}

// Which of these are the SKU of an item, leaving out the item itself
export async function findUsedSkus(tx: Transaction | typeof db, codes: string[], itemId: number | null){
    if(codes.length === 0) return []
    const rows = await tx.select({ sku: itemTable.sku }).from(itemTable).where(and(inArray(itemTable.sku, codes), itemId === null ? undefined : ne(itemTable.id, itemId)))
    return rows.map(({ sku }) => sku)
}
