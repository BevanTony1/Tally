import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { itemTable, saleLineTable, stockBatchTable, stockEntryTable } from '@/db/schema'
import type { Transaction } from './dal'

// Changes what an item costs, for what comes in from now on. Lock the item before.
export async function setItemCost(tx: Transaction, itemId: number, cost: string | null){
    await tx.update(itemTable).set({ cost }).where(eq(itemTable.id, itemId))
    if(cost === null) return
    // What had no cost yet gets it too, also what was sold already
    await tx.update(stockBatchTable).set({ cost }).where(and(eq(stockBatchTable.itemId, itemId), isNull(stockBatchTable.cost)))
    await tx.update(saleLineTable).set({ cost }).where(and(eq(saleLineTable.itemId, itemId), isNull(saleLineTable.cost),
        sql`not exists (select 1 from ${stockEntryTable} e where e.sale_id = "sale_lines"."sale_id" and e.item_id = "sale_lines"."item_id")`))
}
