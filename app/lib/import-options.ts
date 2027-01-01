import { unitNames, units, type Unit } from './item-options'

export const importRoute = '/item/import'
// A download, so not for the Link of Next.js
export const templateRoute = '/api/items/template'

// The key is the value of an item it fills in. The label is what the template calls it, the others are also recognized.
export const importColumns = {
    name: { label: 'Name', others: ['item', 'item name'] },
    sku: { label: 'SKU', others: ['code', 'item code', 'sku code'] },
    unit: { label: 'Unit', others: [] },
    category: { label: 'Category', others: [] },
    price: { label: 'Price', others: ['price per unit', 'unit price', 'selling price'] },
    cost: { label: 'Cost', others: ['cost per unit', 'unit cost'] },
    hasStock: { label: 'Has stock', others: [] },
    minimumStock: { label: 'Minimum stock', others: ['min stock', 'minimum'] },
    openingStock: { label: 'Opening stock', others: [] },
    description: { label: 'Description', others: [] }
}

export type ImportColumn = keyof typeof importColumns

export const importColumnNames = Object.keys(importColumns) as ImportColumn[]

export const maxImportRows = 2000
// What the server takes is 1 MB at most, and it needs some room for the rest of the request
export const maxImportBytes = 900_000

// What a cell with a date becomes. Excel makes dates of codes like 1-2, and then the code is gone.
export const dateMark = '#DATE!'

// Like #N/A, when a formula in the spreadsheet didn't work
export const formulaError = /^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|SPILL!|CALC!|GETTING_DATA|FIELD!|BLOCKED!|CONNECT!|UNKNOWN!|EXTERNAL!|BUSY!|PYTHON!)$/

// The cells are in the order of the columns. The row is its number in the spreadsheet.
export type ImportData = { columns: ImportColumn[], rows: { row: number, cells: string[] }[] }

export type ImportStatus = 'new' | 'existing' | 'mistake'

export const importStatuses = {
    new: { label: 'New', variant: 'default' },
    existing: { label: 'Already there', variant: 'outline' },
    mistake: { label: 'Mistake', variant: 'destructive' }
} as const

// In the same order as the rows, with what is wrong
export type ImportResult = { status: ImportStatus, problems: string[] }

// Small letters without anything between brackets, so "Price (PHP)" is also the price. Stops at every bracket, or a text with
// thousands of them would take seconds.
const simplify = (text: string) => text.toLowerCase().replace(/\([^()]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const columnsByLabel = new Map(importColumnNames.flatMap((name) => [importColumns[name].label, ...importColumns[name].others].map((label) => [simplify(label), name] as const)))

export const findImportColumn = (heading: string) => columnsByLabel.get(simplify(heading))

const otherUnits: Record<Unit, string[]> = {
    piece: ['pieces', 'pc', 'pcs'], box: ['boxes'], pack: ['packs'], kg: ['kilograms', 'kilo', 'kilos'], g: ['grams'],
    liter: ['liters', 'litre', 'litres', 'l'], ml: ['milliliters', 'millilitre', 'millilitres'], meter: ['meters', 'metre', 'metres', 'm'], hour: ['hours', 'hr', 'hrs']
}

const unitsByLabel = new Map(unitNames.flatMap((name) => [name, units[name].label, ...otherUnits[name]].map((label) => [simplify(label), name] as const)))

// Takes what is saved, like kg, and what the screens show, like Kilogram (kg)
export const findUnit = (text: string) => unitsByLabel.get(simplify(text))

// Undefined when it is neither
export function parseYesNo(text: string){
    const answer = text.trim().toLowerCase()
    if(['yes', 'y', 'true', '1'].includes(answer)) return true
    if(['no', 'n', 'false', '0'].includes(answer)) return false
}
