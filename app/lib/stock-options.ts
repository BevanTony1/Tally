// The key is what gets saved in stock_entries.type, so don't rename keys that are in use
export const stockEntryTypes = {
    opening: { label: 'Opening', isIn: true },
    in: { label: 'Stock in', isIn: true },
    out: { label: 'Stock out', isIn: false },
    receipt: { label: 'Received', isIn: true },
    sale: { label: 'Sold', isIn: false },
    return: { label: 'Returned', isIn: true },
    transfer_out: { label: 'Moved out', isIn: false },
    transfer_in: { label: 'Moved in', isIn: true },
    count_in: { label: 'Found', isIn: true },
    count_out: { label: 'Missing', isIn: false }
}

// These bring in something new, with a cost of its own. Stock that is moved or returned keeps the cost it had.
const batchTypes: string[] = ['opening', 'in', 'receipt', 'count_in'] satisfies (keyof typeof stockEntryTypes)[]

export const isNewBatch = (type: StockEntryType) => batchTypes.includes(type)

export type StockEntryType = keyof typeof stockEntryTypes

export const stockEntryTypeNames = Object.keys(stockEntryTypes) as StockEntryType[]

// What can be chosen for a new entry. The others are added by creating an item, receiving a purchase order, selling, returning, moving or counting stock.
export const newStockEntryTypeNames = ['in', 'out'] as const satisfies StockEntryType[]

export type NewStockEntryType = typeof newStockEntryTypeNames[number]
