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

export const defaultUnit: Unit = 'piece'
export const unitNames = Object.keys(units) as Unit[]

// What an item has, as the forms and lists use it. The price is text, because numbers can't hold every amount exactly.
export type ItemValues = {
    name: string
    sku: string
    unit: Unit
    category: string
    price: string
    hasStock: boolean
    description: string
}

export const stockLabel = (hasStock: boolean) => hasStock ? 'Has stock' : 'No stock'
