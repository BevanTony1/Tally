import type { Unit } from './item-options'

// The unit is null for the one of the item
export type ItemBarcode = { code: string, unit: Unit | null }

export const maxBarcodes = 50

export type Scannable = { sku: string, barcodes: ItemBarcode[] }

// SKUs and barcodes are saved like this, so a scan is compared like this
const toCode = (text: string) => text.trim().toUpperCase()

// The barcode that was scanned, or nothing when it isn't one of this item
export function findBarcode({ barcodes }: Scannable, scanned: string){
    const code = toCode(scanned)
    return barcodes.find((barcode) => barcode.code === code)
}

// By its barcode or its SKU. Two items never have the same one.
export const isScanned = (item: Scannable, scanned: string) => item.sku === toCode(scanned) || findBarcode(item, scanned) !== undefined

// A code can have a space that doesn't break the line, but people type a normal one
const toSearchText = (text: string) => text.replaceAll('\u00a0', ' ').toLowerCase()

// For searching by a part of it
export const hasBarcodeLike = ({ barcodes }: Scannable, text: string) => barcodes.some(({ code }) => toSearchText(code).includes(toSearchText(text)))
