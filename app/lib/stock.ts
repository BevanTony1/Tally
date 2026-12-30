import 'server-only'
import { and, asc, eq, inArray, lt, sql, type SQL } from 'drizzle-orm'
import { itemTable, stockEntryTable } from '@/db/schema'
import type { Transaction } from './dal'

// Why stock can't be changed, in words for the user
export class StockError extends Error {}

type NewEntry = typeof stockEntryTable.$inferInsert

// Every change in stock of a saved item goes through here. Pass filter to only allow some items. Throws a StockError when it isn't possible, which also undoes the rest of the transaction.
export async function addStockEntries(tx: Transaction, entries: NewEntry[], filter?: SQL){
    if(entries.length === 0) return
    const itemIds = [...new Set(entries.map((entry) => entry.itemId))]
    // Locked, so changes to the same item wait for each other. Always in the same order, so they can't wait for each other forever.
    const items = await tx.select({ id: itemTable.id, name: itemTable.name, hasStock: itemTable.hasStock }).from(itemTable)
        .where(and(inArray(itemTable.id, itemIds), filter)).orderBy(asc(itemTable.id)).for('update')
    if(items.length < itemIds.length) throw new StockError('This item no longer exists')
    const withoutStock = items.find((item) => !item.hasStock)
    if(withoutStock) throw new StockError(`${withoutStock.name} has no stock to keep track of`)

    await tx.insert(stockEntryTable).values(entries)

    const total = sql<string>`sum(${stockEntryTable.quantity})`
    const [short] = await tx.select({ itemId: stockEntryTable.itemId }).from(stockEntryTable)
        .where(inArray(stockEntryTable.itemId, itemIds)).groupBy(stockEntryTable.itemId).having(lt(total, sql`0`)).limit(1)
    if(short){
        // Without the entries that were just added
        const added = entries.filter((entry) => entry.itemId === short.itemId).map((entry) => sql`${entry.quantity}::numeric`)
        const [{ onHand }] = await tx.select({ onHand: sql<string>`trim_scale(${total} - (${sql.join(added, sql` + `)}))::text` }).from(stockEntryTable).where(eq(stockEntryTable.itemId, short.itemId))
        throw new StockError(`There is not enough stock of ${items.find((item) => item.id === short.itemId)?.name}, only ${onHand} on hand`)
    }
}
