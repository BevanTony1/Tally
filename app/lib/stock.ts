import 'server-only'
import { and, asc, inArray, lt, sql, type SQL } from 'drizzle-orm'
import { itemTable, locationTable, stockEntryTable } from '@/db/schema'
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
    // Each location by itself, because stock somewhere else can't be taken from here
    const locationIds = [...new Set(entries.map((entry) => entry.locationId))]
    const [short] = await tx.select({ itemId: stockEntryTable.itemId, locationId: stockEntryTable.locationId, total }).from(stockEntryTable)
        .where(and(inArray(stockEntryTable.itemId, itemIds), inArray(stockEntryTable.locationId, locationIds)))
        .groupBy(stockEntryTable.itemId, stockEntryTable.locationId).having(lt(total, sql`0`)).orderBy(asc(stockEntryTable.itemId)).limit(1)
    if(short){
        // Without the entries that were just added
        const added = entries.filter((entry) => entry.itemId === short.itemId && entry.locationId === short.locationId).map((entry) => sql`${entry.quantity}::numeric`)
        const { rows: [{ onHand }] } = await tx.execute<{ onHand: string }>(sql`select trim_scale(${short.total}::numeric - (${sql.join(added, sql` + `)}))::text as "onHand"`)
        const locations = await tx.select({ id: locationTable.id, name: locationTable.name }).from(locationTable)
        const place = locations.length > 1 ? ` at ${locations.find((location) => location.id === short.locationId)?.name}` : ''
        throw new StockError(`There is not enough stock of ${items.find((item) => item.id === short.itemId)?.name}, only ${onHand} on hand${place}`)
    }
}
