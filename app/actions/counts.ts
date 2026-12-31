'use server'

import * as z from 'zod'
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { itemTable, stockCountLineTable, stockCountTable, stockEntryTable, userTable } from '@/db/schema'
import { toThousandths } from '@/app/lib/amounts'
import { countRoute, isDifferent, parseScope } from '@/app/lib/count-options'
import { countLineColumns, type CountLine } from '@/app/lib/counts'
import { verifyPageAccess, type Transaction } from '@/app/lib/dal'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { optionalQuantitySchema, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const goneMessage = 'This stock count no longer exists'
const finishedMessage = 'This stock count is finished, so it can\'t change anymore'

// Postgres takes a limited number of values at once
const batchSize = 2000
const toBatches = <T>(rows: T[]) => Array.from({ length: Math.ceil(rows.length / batchSize) }, (_, index) => rows.slice(index * batchSize, (index + 1) * batchSize))

export type CountValues = { countKey: string, locationId: string, scope: string, note: string }

export type CountFormState = {
    message?: string
    errors?: { [Key in keyof CountValues]?: string }
    inputs: CountValues
} | null

const countSchema = z.object({
    countKey: z.uuid(),
    locationId: locationIdSchema,
    scope: z.string().max(300).transform(parseScope).refine((category) => category !== undefined, 'Choose what to count'),
    note: z.string().trim().max(255, 'Note is too long')
})

export async function startCount(prevState: CountFormState, formData: FormData): Promise<CountFormState> {
    const { userId, itemFilter } = await verifyPageAccess(countRoute, 'canCreate')

    const inputs: CountValues = {
        countKey: String(formData.get('countKey') ?? ''),
        locationId: String(formData.get('locationId') ?? ''),
        scope: String(formData.get('scope') ?? ''),
        note: String(formData.get('note') ?? '')
    }
    const parsedData = countSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors: { [Key in keyof CountValues]?: string } = {}
        for(const { path: [field], message } of parsedData.error.issues) errors[field as keyof CountValues] ??= message
        return { message: errors.countKey ? 'Could not save' : undefined, errors, inputs }
    }

    const { countKey, locationId, scope: category = null, note } = parsedData.data
    let countId: number
    try {
        countId = await db.transaction(async (tx) => {
            const location = await findLocation(tx, locationId)
            // One at a time for each location, so two counts can't take the same item
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`start-count-${location.id}`}, 0))`)
            // The same form can arrive twice, when the answer to the first one got lost
            const [earlier] = await tx.select({ id: stockCountTable.id, createdById: stockCountTable.createdById }).from(stockCountTable).where(eq(stockCountTable.countKey, countKey)).limit(1)
            if(earlier && earlier.createdById !== userId) throw new StockError('Could not save. Reload the page and try again.')
            if(earlier) return earlier.id

            // Locked, so they can't be deleted until this is saved
            const items = await tx.select({ id: itemTable.id }).from(itemTable)
                .where(and(eq(itemTable.hasStock, true), category === null ? undefined : eq(itemTable.category, category), itemFilter)).orderBy(asc(itemTable.id)).for('key share')
            if(items.length === 0) throw new StockError(category === null ? 'There are no items with stock to count' : 'There are no items with stock in this category')

            // Finishing both would correct the same difference twice
            for(const batch of toBatches(items)){
                const [taken] = await tx.select({ item: itemTable.name, countId: stockCountTable.id }).from(stockCountLineTable)
                    .innerJoin(stockCountTable, eq(stockCountLineTable.countId, stockCountTable.id)).innerJoin(itemTable, eq(stockCountLineTable.itemId, itemTable.id))
                    .where(and(eq(stockCountTable.locationId, location.id), isNull(stockCountTable.finishedAt), inArray(stockCountLineTable.itemId, batch.map((item) => item.id)))).orderBy(asc(itemTable.name)).limit(1)
                if(taken) throw new StockError(`${taken.item} is already in stock count #${taken.countId}, which is still open. Finish or delete that one first.`)
            }

            const [{ id }] = await tx.insert(stockCountTable).values({ countKey, locationId: location.id, category, note, createdById: userId }).returning({ id: stockCountTable.id })
            for(const batch of toBatches(items)) await tx.insert(stockCountLineTable).values(batch.map((item) => ({ countId: id, itemId: item.id })))
            return id
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        // What is on the screen can be out of date, like the locations
        revalidatePath('/', 'layout')
        return { message: error.message, inputs }
    }

    revalidatePath('/', 'layout')
    await setToast(`Stock count #${countId} started`)
    redirect(`${countRoute}/${countId}`)
}

// The line as it is now, which can be something else than what was sent
export type CountedResult = { message?: string, line?: CountLine }

const countedSchema = z.object({
    countId: idSchema,
    lineId: idSchema,
    // Empty is not counted
    quantity: z.string().max(50).transform((quantity) => quantity.trim() || null).pipe(z.union([z.null(), optionalQuantitySchema])),
    seen: z.string().max(50)
})

const isSame = (first: string | null, second: string | null) => first === second || (first !== null && second !== null && toThousandths(first) === toThousandths(second))

// Saves one item, and compares it with the stock at this moment. Pass the version of the line that the screen showed before as seen, so nobody overwrites what someone else just filled in.
export async function saveCounted(countId: number, lineId: number, quantity: string, seen: string): Promise<CountedResult> {
    const { userId, itemFilter } = await verifyPageAccess(countRoute, 'canCreate')

    const parsedData = countedSchema.safeParse({ countId, lineId, quantity, seen })
    if(!parsedData.success){
        const { path: [field] } = parsedData.error.issues[0]
        return { message: field === 'quantity' ? 'Must be a number like 12 or 2.5' : 'Could not save' }
    }

    const { data } = parsedData
    return db.transaction(async (tx) => {
        // Can't be finished or deleted until this is saved
        const [stockCount] = await tx.select({ locationId: stockCountTable.locationId, finishedAt: stockCountTable.finishedAt }).from(stockCountTable).where(eq(stockCountTable.id, data.countId)).for('share')
        if(!stockCount) return { message: goneMessage }
        const [found] = await tx.select({ itemId: stockCountLineTable.itemId }).from(stockCountLineTable).where(and(eq(stockCountLineTable.id, data.lineId), eq(stockCountLineTable.countId, data.countId))).limit(1)
        // Locked like for every change in stock. So a sale at the same moment is either in what is expected, or comes after it.
        const [item] = found ? await tx.select({ id: itemTable.id, name: itemTable.name, hasStock: itemTable.hasStock }).from(itemTable).where(and(eq(itemTable.id, found.itemId), itemFilter)).for('update') : []
        if(!item) return { message: 'This item no longer exists' }

        const selectLine = async (): Promise<CountLine> => {
            const [line] = await tx.select(countLineColumns).from(stockCountLineTable).innerJoin(itemTable, eq(stockCountLineTable.itemId, itemTable.id)).leftJoin(userTable, eq(stockCountLineTable.countedById, userTable.id)).where(eq(stockCountLineTable.id, data.lineId))
            return line
        }
        const line = await selectLine()
        if(stockCount.finishedAt) return { message: finishedMessage, line }
        if(line.version !== data.seen){
            // Also when the same was sent twice, because the answer to the first one got lost. It stays compared with the stock of the first time.
            if(isSame(line.counted, data.quantity)) return { line }
            return { message: line.counted === null ? 'Someone else emptied this meanwhile.' : `${line.countedBy ?? 'Someone else'} filled in ${line.counted} meanwhile. Fill in yours again if that is wrong.`, line }
        }
        if(data.quantity !== null && !item.hasStock) return { message: `${item.name} has no stock to keep track of anymore`, line }

        const onHand = sql`(select coalesce(sum(${stockEntryTable.quantity}), 0) from ${stockEntryTable} where ${stockEntryTable.itemId} = ${item.id} and ${stockEntryTable.locationId} = ${stockCount.locationId})`
        await tx.update(stockCountLineTable).set({
            ...(data.quantity === null ? { counted: null, expected: null, countedById: null } : { counted: data.quantity, expected: onHand, countedById: userId }),
            // The clock of the database, because it is more exact
            updatedAt: sql`clock_timestamp()`
        }).where(eq(stockCountLineTable.id, data.lineId))
        return { line: await selectLine() }
    })
}

// The count when this user can change all of it. Locked, so nothing can be filled in until the transaction is done.
async function selectWholeCount(tx: Transaction, countId: number, itemFilter: Awaited<ReturnType<typeof verifyPageAccess>>['itemFilter']){
    const [stockCount] = await tx.select({ id: stockCountTable.id, locationId: stockCountTable.locationId, finishedAt: stockCountTable.finishedAt, finishedById: stockCountTable.finishedById }).from(stockCountTable).where(eq(stockCountTable.id, countId)).for('update')
    if(!stockCount) throw new StockError(goneMessage)
    const lines = await tx.select({ id: stockCountLineTable.id, itemId: stockCountLineTable.itemId, counted: stockCountLineTable.counted, difference: countLineColumns.difference }).from(stockCountLineTable)
        .innerJoin(itemTable, eq(stockCountLineTable.itemId, itemTable.id)).where(and(eq(stockCountLineTable.countId, countId), itemFilter)).orderBy(asc(stockCountLineTable.itemId))
    if(itemFilter){
        const [{ total }] = await tx.select({ total: sql<number>`count(*)::int` }).from(stockCountLineTable).where(eq(stockCountLineTable.countId, countId))
        // The same as one that doesn't exist, when none of the items is theirs
        if(lines.length === 0) throw new StockError(goneMessage)
        if(lines.length < total) throw new StockError('This stock count has items you can\'t see, so someone else has to do this')
    }
    return { stockCount, lines }
}

const finishSchema = z.object({
    countId: idSchema,
    date: pastDateSchema,
    counted: z.int().nonnegative(),
    differences: z.record(z.string().regex(/^[1-9]\d{0,9}$/), z.string().max(50))
})

// Corrects the stock with every difference. Pass what the screen showed, so nothing else changes than what was confirmed there.
export async function finishCount(countId: number, date: string, counted: number, differences: Record<string, string>): Promise<{ message?: string }> {
    const { userId, itemFilter } = await verifyPageAccess(countRoute, 'canEdit')

    const parsedData = finishSchema.safeParse({ countId, date, counted, differences })
    if(!parsedData.success) return { message: 'Could not finish. Reload the page and try again.' }

    const { data } = parsedData
    try {
        await db.transaction(async (tx) => {
            const { stockCount, lines } = await selectWholeCount(tx, data.countId, itemFilter)
            if(stockCount.finishedAt){
                // The same can arrive twice, when the answer to the first one got lost
                if(stockCount.finishedById === userId) return
                throw new StockError('Someone else finished this stock count already')
            }
            const countedLines = lines.filter((line) => line.counted !== null)
            if(countedLines.length === 0) throw new StockError('Fill in at least one item first')
            const changes = countedLines.flatMap(({ id, itemId, difference }) => isDifferent(difference) ? [{ id, itemId, difference }] : [])
            if(countedLines.length !== data.counted || changes.length !== Object.keys(data.differences).length || changes.some((line) => data.differences[line.id] !== line.difference)){
                throw new StockError('Something was filled in or emptied meanwhile. Check the differences, and finish it again.')
            }

            // In the order of the items, because adding entries locks them in that order everywhere
            for(const batch of toBatches(changes)){
                await addStockEntries(tx, batch.map(({ itemId, difference }) => ({
                    itemId, locationId: stockCount.locationId, type: difference.startsWith('-') ? 'count_out' as const : 'count_in' as const, quantity: difference, date: data.date, reason: `Stock count #${stockCount.id}`, countId: stockCount.id, createdById: userId
                })), itemFilter).catch((error: unknown) => {
                    // Stock was taken after counting, more than there can have been
                    throw error instanceof StockError ? new StockError(`${error.message}. Count that item again, or empty it. Nothing was changed yet.`) : error
                })
            }
            await tx.update(stockCountTable).set({ finishedAt: new Date(), finishedById: userId }).where(eq(stockCountTable.id, stockCount.id))
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        return { message: error.message }
    }

    revalidatePath('/', 'layout')
    await setToast(`Stock count #${data.countId} finished`)
    return {}
}

// Only while it is open, because then the stock didn't change yet
export async function deleteCount(countId: number): Promise<void> {
    const { itemFilter } = await verifyPageAccess(countRoute, 'canDelete')

    const id = idSchema.parse(countId)
    let problem: string | undefined
    try {
        await db.transaction(async (tx) => {
            const { stockCount } = await selectWholeCount(tx, id, itemFilter)
            if(stockCount.finishedAt) throw new StockError('This stock count is finished, so it can\'t be deleted')
            await tx.delete(stockCountTable).where(eq(stockCountTable.id, id))
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        problem = error.message
    }

    revalidatePath('/', 'layout')
    await setToast(problem ?? 'Stock count deleted')
    // Stays on the count when it is still there
    if(!problem || problem === goneMessage) redirect(countRoute)
}
