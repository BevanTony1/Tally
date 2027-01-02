import type { StockEntryType } from './stock-options'

// The key is what gets saved in items.unit, so don't rename keys that are in use
export const units = {
    piece: { label: 'Piece' },
    box: { label: 'Box' },
    pack: { label: 'Pack' },
    kg: { label: 'Kilogram (kg)' },
    g: { label: 'Gram (g)' },
    liter: { label: 'Liter (L)' },
    ml: { label: 'Milliliter (ml)' },
    meter: { label: 'Meter (m)' },
    hour: { label: 'Hour' }
}

export type Unit = keyof typeof units

// Like "box" or "kg", for in a sentence
export const unitWord = (unit: Unit) => /\((.+)\)$/.exec(units[unit].label)?.[1] ?? units[unit].label.toLowerCase()

export const defaultUnit: Unit = 'piece'
export const unitNames = Object.keys(units) as Unit[]

// Another unit of an item, as the form has it. The price is empty when it is only for buying.
export type ItemUnitValues = { unit: Unit, size: string, price: string }

// As the form has it. The unit is empty for the one of the item.
export type ItemBarcodeValues = { code: string, unit: Unit | '' }

// What an item has, as the forms and lists use it. The price is text, because numbers can't hold every amount exactly.
export type ItemValues = {
    name: string
    sku: string
    unit: Unit
    // The others it is bought or sold in
    units: ItemUnitValues[]
    barcodes: ItemBarcodeValues[]
    category: string
    price: string
    // Empty when it isn't known. Only for those who can see costs.
    cost: string
    // What the screen showed before, to only save a cost that was changed
    shownCost: string
    hasStock: boolean
    // Empty for none
    minimumStock: string
    // Only when creating an item, later changes are stock entries
    openingStock: string
    // Where that is, only when there is more than one location
    locationId: string
    description: string
}

// An item as it was saved
export type SavedItem = Omit<ItemValues, 'units' | 'barcodes' | 'price' | 'cost' | 'shownCost' | 'minimumStock' | 'openingStock' | 'locationId'> & { id: number, price: string | null, cost: string | null, minimumStock: string | null, createdBy: string | null, onHand: string }

// What came in at one time and isn't gone yet. The id is the one of its stock entry.
export type ItemBatch = { id: number, date: string, type: StockEntryType, reason: string, cost: string | null, left: string, value: string | null }

export const lowStockLabel = 'Low stock'
export const stockLabel = (hasStock: boolean) => hasStock ? 'Has stock' : 'No stock'
