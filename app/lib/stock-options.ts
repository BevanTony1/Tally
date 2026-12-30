// The key is what gets saved in stock_entries.type, so don't rename keys that are in use
export const stockEntryTypes = {
    opening: { label: 'Opening', isIn: true },
    in: { label: 'Stock in', isIn: true },
    out: { label: 'Stock out', isIn: false },
    receipt: { label: 'Received', isIn: true },
    sale: { label: 'Sold', isIn: false }
}

export type StockEntryType = keyof typeof stockEntryTypes

export const stockEntryTypeNames = Object.keys(stockEntryTypes) as StockEntryType[]

// What can be chosen for a new entry. The others are added by creating an item, receiving a purchase order or selling.
export const newStockEntryTypeNames = ['in', 'out'] as const satisfies StockEntryType[]

export type NewStockEntryType = typeof newStockEntryTypeNames[number]
