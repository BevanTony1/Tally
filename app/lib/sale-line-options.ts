import { formatCents, lineCents } from './amounts'
import type { ItemBarcode } from './barcode-options'
import type { Unit } from './item-options'
import { ownSize, type ItemUnit } from './unit-options'

// The lines someone fills in to sell something, which invoices and quotations have in common

// The unit is empty for the one of the item
export type SaleLineValues = { itemId: string, unit: string, quantity: string, price: string }

export const emptySaleLine: SaleLineValues = { itemId: '', unit: '', quantity: '', price: '' }

// Only with the units that have a price, because the others are for buying
export type SellableItem = { id: number, name: string, sku: string, barcodes: ItemBarcode[], unit: Unit, price: string | null, units: ItemUnit[] }

// A line that was saved before, like in a quotation, with how many were in its unit then
export type SavedSaleLine = { itemId: number, unit: Unit, unitSize: string, quantity: string, price: string }

// How many are in the unit of a line now. Undefined without an item, and when it isn't sold in that unit anymore.
export function getLineSize(line: SaleLineValues, item: SellableItem | undefined){
    if(!item) return undefined
    return line.unit === '' || line.unit === item.unit ? ownSize : item.units.find((other) => other.unit === line.unit)?.size
}

// What a form starts with when the lines were saved before
export const toSaleLineValues = (lines: SavedSaleLine[], items: SellableItem[]): SaleLineValues[] => lines.map(({ itemId, unit, quantity, price }) => (
    { itemId: String(itemId), unit: items.find((item) => item.id === itemId)?.unit === unit ? '' : unit, quantity, price }
))

// With the unit and its size as shown, so the server can check that a box still holds as much as the user saw
export const toSentLines = (lines: SaleLineValues[], items: SellableItem[]) => lines.map((line) => {
    const item = items.find((item) => String(item.id) === line.itemId)
    return { ...line, unit: line.unit || item?.unit || '', size: getLineSize(line, item) }
})

// The saved line that this one still is, as long as the item and the unit are the same
export const findSavedLine = (line: SaleLineValues, item: SellableItem | undefined, saved: SavedSaleLine[]) => (
    saved.find((other) => String(other.itemId) === line.itemId && other.unit === (line.unit || item?.unit))
)

// Whether a unit holds something else than when the line was saved
export function isOutdatedLine(line: SaleLineValues, items: SellableItem[], saved: SavedSaleLine[]){
    const item = items.find((item) => String(item.id) === line.itemId)
    const size = getLineSize(line, item)
    const savedSize = findSavedLine(line, item, saved)?.unitSize
    return size !== undefined && savedSize !== undefined && size !== savedSize
}

export const sumLines = (lines: SaleLineValues[]) => lines.reduce((sum, line) => sum + (lineCents(line.quantity, line.price) ?? BigInt(0)), BigInt(0))

export const lineAmountText = (line: Pick<SaleLineValues, 'quantity' | 'price'>) => {
    const cents = lineCents(line.quantity, line.price)
    return cents === null ? null : formatCents(cents)
}
