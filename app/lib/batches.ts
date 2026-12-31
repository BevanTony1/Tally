import 'server-only'
import { sql } from 'drizzle-orm'
import { returnTable, stockBatchLineTable, stockBatchTable, stockEntryTable } from '@/db/schema'
import { formatThousandths, toThousandths } from './amounts'
import type { Transaction } from './dal'
import { isNewBatch, type StockEntryType } from './stock-options'

type SavedEntry = { id: number, itemId: number, locationId: number, type: StockEntryType, quantity: string, transferId: number | null, returnId: number | null }

// A part of a batch. The quantity is in thousandths, because numbers can't hold every amount exactly.
type Piece = { batchId: number, quantity: bigint }

const zero = BigInt(0)
// Postgres takes at most 65535 values at once
const lineStep = 5000

// Takes a quantity from the first pieces, and leaves the rest in there for the next one
function take(pieces: Piece[], quantity: bigint, entry: SavedEntry){
    const taken: Piece[] = []
    let missing = quantity
    for(const piece of pieces){
        if(missing === zero) break
        const part = piece.quantity < missing ? piece.quantity : missing
        if(part === zero) continue
        piece.quantity -= part
        missing -= part
        taken.push({ batchId: piece.batchId, quantity: part })
    }
    // Every entry is in batches, so this only happens when the stock was changed around the app
    if(missing > zero) throw new Error(`The batches of item ${entry.itemId} don't match its stock`)
    return taken
}

type PieceRow = { batchId: number, itemId: number, locationId: number, quantity: string }

const toPieces = (rows: PieceRow[]) => rows.map((row) => ({ ...row, quantity: toThousandths(row.quantity)! }))

// What is left at these locations, what came in first at the top
async function selectLeft(tx: Transaction, entries: SavedEntry[]){
    const ids = (key: 'itemId' | 'locationId') => sql.join([...new Set(entries.map((entry) => entry[key]))].map((id) => sql`${id}`), sql`, `)
    return toPieces(await tx.execute<PieceRow>(sql`select b.entry_id as "batchId", b.item_id as "itemId", e.location_id as "locationId", sum(l.quantity)::text as quantity
        from ${stockBatchTable} b join ${stockEntryTable} o on o.id = b.entry_id join ${stockBatchLineTable} l on l.batch_id = b.entry_id join ${stockEntryTable} e on e.id = l.entry_id
        where b.item_id in (${ids('itemId')}) and e.location_id in (${ids('locationId')})
        group by b.entry_id, b.item_id, e.location_id, o.date having sum(l.quantity) > 0 order by o.date, b.entry_id`, 'objects'))
}

// What a sale took and what didn't go back in stock yet, what was taken last at the top
async function selectSold(tx: Transaction, returnId: number){
    return toPieces(await tx.execute<PieceRow>(sql`with sale as (select r.sale_id as id from ${returnTable} r where r.id = ${returnId})
        select b.entry_id as "batchId", b.item_id as "itemId", 0 as "locationId", (-sum(l.quantity))::text as quantity
        from ${stockEntryTable} e join ${stockBatchLineTable} l on l.entry_id = e.id join ${stockBatchTable} b on b.entry_id = l.batch_id join ${stockEntryTable} o on o.id = b.entry_id
        where e.sale_id = (select id from sale) or e.return_id in (select r.id from ${returnTable} r where r.sale_id = (select id from sale))
        group by b.entry_id, b.item_id, o.date having sum(l.quantity) < 0 order by o.date desc, b.entry_id desc`, 'objects'))
}

// Follows what new entries bring in or take out, first in, first out for each location. Only addStockEntries calls this. It locked the items, so nobody else takes from the same batches meanwhile.
// costs is what one unit costs by item, for what comes in.
export async function addToBatches(tx: Transaction, entries: SavedEntry[], costs: Map<number, string | null>){
    const isOut = (entry: SavedEntry) => entry.quantity.startsWith('-')
    const outgoing = entries.filter(isOut)
    const left = outgoing.length > 0 ? await selectLeft(tx, outgoing) : []
    // Taken together by item and location, so a long count doesn't search the whole list for each entry
    const leftByPlace = Map.groupBy(left, (piece) => `${piece.itemId}-${piece.locationId}`)
    const returnId = entries.find((entry) => entry.type === 'return')?.returnId
    const sold = returnId ? await selectSold(tx, returnId) : []

    // What was moved, to put the same in the other location
    const moved = new Map<string, Piece[]>()
    const batches: (typeof stockBatchTable.$inferInsert)[] = []
    const lines: (typeof stockBatchLineTable.$inferInsert)[] = []
    // A move is taken out of one location before it is put in the other
    for(const entry of [...outgoing, ...entries.filter((entry) => !isOut(entry))]){
        const quantity = toThousandths(entry.quantity.replace('-', ''))!
        let pieces: Piece[]
        if(isOut(entry)){
            pieces = take(leftByPlace.get(`${entry.itemId}-${entry.locationId}`) ?? [], quantity, entry)
            if(entry.transferId !== null) moved.set(`${entry.transferId}-${entry.itemId}`, pieces)
        } else if(isNewBatch(entry.type)){
            batches.push({ entryId: entry.id, itemId: entry.itemId, cost: costs.get(entry.itemId) })
            pieces = [{ batchId: entry.id, quantity }]
        } else {
            const source = entry.type === 'return' ? sold.filter((piece) => piece.itemId === entry.itemId) : moved.get(`${entry.transferId}-${entry.itemId}`)?.map((piece) => ({ ...piece })) ?? []
            pieces = take(source, quantity, entry)
        }
        const sign = isOut(entry) ? '-' : ''
        lines.push(...pieces.map((piece) => ({ entryId: entry.id, batchId: piece.batchId, quantity: `${sign}${formatThousandths(piece.quantity)}` })))
    }
    if(batches.length > 0) await tx.insert(stockBatchTable).values(batches)
    for(let start = 0; start < lines.length; start += lineStep) await tx.insert(stockBatchLineTable).values(lines.slice(start, start + lineStep))
}
