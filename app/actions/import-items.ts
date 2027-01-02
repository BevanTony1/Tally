'use server'

import * as z from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { inArray } from 'drizzle-orm'
import { db } from '@/db/index'
import { itemTable } from '@/db/schema'
import { findUsedBarcodes, lockCodes } from '@/app/lib/barcodes'
import { verifyPageAccess } from '@/app/lib/dal'
import { dateMark, findUnit, formulaError, importColumnNames, importColumns, maxImportRows, parseYesNo, type ImportColumn, type ImportData, type ImportResult } from '@/app/lib/import-options'
import { defaultUnit, unitNames, units } from '@/app/lib/item-options'
import { itemSchema } from '@/app/lib/item-schema'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { addStockEntries, StockError } from '@/app/lib/stock'
import { getServerToday, isPositive, pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const importSchema = z.object({
    columns: z.array(z.enum(importColumnNames)).max(importColumnNames.length).refine((columns) => new Set(columns).size === columns.length),
    // Postgres can't save a character 0
    rows: z.array(z.object({ row: z.int().positive(), cells: z.array(z.string().refine((cell) => !cell.includes('\0'))).max(importColumnNames.length) })).min(1).max(maxImportRows)
})

// Like 4.80001E+12, what is left of a long number. The plus keeps a code like 12E3 out of it.
const brokenCode = /^\d(\.\d+)?E\+\d+$/i

const unitMessage = `Unit must be ${unitNames.map((name) => units[name].label).join(', ').replace(/, ([^,]*)$/, ' or $1')}`

// The item in a row, or what is wrong with it
function readRow(columns: ImportColumn[], cells: string[], canSeeCosts: boolean){
    const problems: string[] = []
    const get = (name: ImportColumn) => {
        const cell = (cells[columns.indexOf(name)] ?? '').trim()
        // Only a description has more than one line
        return name === 'description' ? cell.replaceAll('\r\n', '\n') : cell.replace(/\s+/g, (space) => /[\r\n\t]/.test(space) ? ' ' : space)
    }
    const used = columns.filter((name) => name !== 'cost' || canSeeCosts)
    const broken = used.filter((name) => {
        const { label } = importColumns[name], cell = get(name)
        if(cell === dateMark) problems.push(`${label} is a date in the spreadsheet. Make that column text, and fill it in again`)
        else if(formulaError.test(cell)) problems.push(`${label} has a formula that doesn't work`)
        else if(name === 'sku' && brokenCode.test(cell)) problems.push('SKU was shortened by the spreadsheet. Make that column text, and fill in the whole code')
        else return false
        return true
    })
    const unit = get('unit') ? findUnit(get('unit')) : defaultUnit
    if(unit === undefined && !broken.includes('unit')) problems.push(unitMessage)
    const hasStock = get('hasStock') ? parseYesNo(get('hasStock')) : true
    if(hasStock === undefined && !broken.includes('hasStock')) problems.push('Has stock must be Yes or No')

    const parsed = itemSchema.safeParse({
        name: get('name'), sku: get('sku'), unit: unit ?? defaultUnit, category: get('category'), price: get('price'), cost: canSeeCosts ? get('cost') : '',
        hasStock: hasStock ? 'on' : undefined, minimumStock: get('minimumStock'), openingStock: get('openingStock'), locationId: '', description: get('description')
    })
    if(!parsed.success){
        for(const [name, messages] of Object.entries(z.flattenError(parsed.error).fieldErrors)){
            // The form shows these below the field, so there they don't need its name
            if(!broken.includes(name as ImportColumn)) problems.push(messages[0].replace(/^Quantity/, importColumns[name as ImportColumn].label))
        }
    }
    else if(hasStock === false){
        // The minimum is left out without stock, so look at what the file has
        if(Number(get('minimumStock')) > 0) problems.push('Has stock is No, so Minimum stock has to be empty')
        if(isPositive(parsed.data.openingStock)) problems.push('Has stock is No, so Opening stock has to be empty')
    }
    // Also known when something else is wrong, to find it in the other rows
    const sku = broken.includes('sku') ? undefined : itemSchema.shape.sku.safeParse(get('sku')).data
    return { sku, problems, item: problems.length === 0 ? parsed.data : undefined }
}

async function checkRows({ columns, rows }: ImportData, canSeeCosts: boolean){
    const checked = rows.map(({ cells }) => readRow(columns, cells, canSeeCosts))
    // The places in the list, because the numbers of the rows come from the browser
    const placesBySku = new Map<string, number[]>()
    for(const [place, { sku }] of checked.entries()){
        if(sku === undefined) continue
        const places = placesBySku.get(sku)
        if(places) places.push(place)
        else placesBySku.set(sku, [place])
    }
    const skus = [...placesBySku.keys()]
    const saved = new Set(skus.length === 0 ? [] : (await db.select({ sku: itemTable.sku }).from(itemTable).where(inArray(itemTable.sku, skus))).map((item) => item.sku))

    const usedBarcodes = new Set(await findUsedBarcodes(db, skus, null))

    const results = checked.map(({ sku, problems }, place): ImportResult => {
        const samePlace = sku === undefined ? undefined : placesBySku.get(sku)?.find((other) => other !== place)
        if(samePlace !== undefined) return { status: 'mistake', problems: [...problems, `Row ${rows[samePlace].row} has the same SKU`] }
        // It is skipped, so the rest of the row doesn't matter
        if(sku !== undefined && saved.has(sku)) return { status: 'existing', problems: [] }
        // A scan has to find one item
        if(sku !== undefined && usedBarcodes.has(sku)) return { status: 'mistake', problems: [...problems, 'SKU is a barcode of another item'] }
        return { status: problems.length > 0 ? 'mistake' : 'new', problems }
    })
    return { results, newItems: checked.flatMap(({ item }, index) => item && results[index].status === 'new' ? [item] : []) }
}

// What would happen with each row, without saving anything. Null when it isn't from the import screen.
export async function checkItems(data: ImportData): Promise<ImportResult[] | null> {
    const { canSeeCosts } = await verifyPageAccess('/item', 'canCreate')
    const parsedData = importSchema.safeParse(data)
    return parsedData.success ? (await checkRows(parsedData.data, canSeeCosts)).results : null
}

const mistakeMessage = 'Nothing was imported, because some rows have a mistake.'

export type ImportProblem = { message: string, results?: ImportResult[] }

// Adds all new items, or nothing. Returns why it didn't work, with the rows checked again.
export async function importItems(data: ImportData, locationId: string, today: string): Promise<ImportProblem> {
    const { userId, canSeeCosts } = await verifyPageAccess('/item', 'canCreate')
    const parsedData = importSchema.safeParse(data)
    const parsedLocation = locationIdSchema.safeParse(locationId)
    if(!parsedData.success || !parsedLocation.success) return { message: 'Could not import. Reload the page and try again.' }

    const { results, newItems } = await checkRows(parsedData.data, canSeeCosts)
    if(results.some((result) => result.status === 'mistake')) return { message: mistakeMessage, results }

    // The browser knows which day it is for the user
    const date = pastDateSchema.catch(getServerToday).parse(today)
    let added: number | null = 0
    try {
        added = await db.transaction(async (tx) => {
            if(newItems.length === 0) return 0
            await lockCodes(tx)
            // Someone can have added one meanwhile
            if((await findUsedBarcodes(tx, newItems.map((item) => item.sku), null)).length > 0) return null
            // Always in the same order, so two imports with the same SKUs can't wait for each other forever
            const items = newItems.toSorted((a, b) => a.sku < b.sku ? -1 : 1)
            // Someone can have added one of these meanwhile. That one is skipped, like the others that were already there.
            const saved = await tx.insert(itemTable).values(items.map((item) => ({
                name: item.name, sku: item.sku, unit: item.unit, category: item.category, price: item.price, cost: item.cost,
                hasStock: item.hasStock, minimumStock: item.minimumStock, description: item.description, createdById: userId
            }))).onConflictDoNothing({ target: itemTable.sku }).returning({ id: itemTable.id, sku: itemTable.sku })
            const ids = new Map(saved.map((item) => [item.sku, item.id]))
            const opening = items.flatMap(({ sku, openingStock }) => {
                const itemId = ids.get(sku)
                return itemId !== undefined && isPositive(openingStock) ? [{ itemId, quantity: openingStock }] : []
            })
            if(opening.length > 0){
                const location = await findLocation(tx, parsedLocation.data)
                await addStockEntries(tx, opening.map((entry) => ({ ...entry, locationId: location.id, type: 'opening' as const, date, reason: 'Opening stock', createdById: userId })))
            }
            return saved.length
        })
    } catch (error) {
        if(!(error instanceof StockError)) throw error
        // The locations on the screen can be out of date
        revalidatePath('/', 'layout')
        return { message: error.message, results }
    }
    if(added === null) return { message: mistakeMessage, results: (await checkRows(parsedData.data, canSeeCosts)).results }
    if(added === 0) return { message: 'Nothing was imported, because all these items are already there.', results: (await checkRows(parsedData.data, canSeeCosts)).results }

    revalidatePath('/', 'layout')
    const skipped = results.length - added
    await setToast(`${added === 1 ? '1 item' : `${added.toLocaleString('en')} items`} imported${skipped > 0 ? `, ${skipped.toLocaleString('en')} already there` : ''}`)
    redirect('/item')
}
