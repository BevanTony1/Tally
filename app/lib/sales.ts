import 'server-only'
import { and, asc, eq, inArray, type SQL } from 'drizzle-orm'
import { customerTable, itemTable, itemUnitTable, saleLineTable, saleTable } from '@/db/schema'
import { selectTax } from './accounting'
import { formatAmount, formatCents, lineCents, toCents, toThousandths } from './amounts'
import type { Currency } from './company-options'
import type { Transaction } from './dal'
import type { Unit } from './item-options'
import { addStockEntries } from './stock'
import { addTax, type Tax } from './tax-options'
import { inexactMessage, ownSize, toOwnQuantity } from './unit-options'

// What the POS and invoices have in common: something is sold, which takes it out of the stock. Quotations use the same check of the lines.

// Thrown to undo everything, with words for the user
export class SaleError extends Error {}

export const saleChangedMessage = 'A price, the tax or an item was changed meanwhile. Check the new total and try again.'

// The unit and its size aren't there when the screen didn't know them. The size is what the user saw.
type NewSaleLine = { itemId: number, unit?: Unit, size?: string, quantity: string, price: string }

type PrepareOptions = {
    lines: NewSaleLine[]
    // Which items this user can sell
    itemFilter: SQL | undefined
    // Whether someone can sell for another price than the one of the item
    canSetPrice: boolean
    // Off for a quotation, which takes nothing out of the stock. The items are only kept from being deleted then.
    takesStock?: boolean
}

// Locks the items and works out what the sale is. Nothing is saved yet, so the caller can still check the total.
export async function prepareSale(tx: Transaction, { lines, itemFilter, canSetPrice, takesStock = true }: PrepareOptions){
    const itemIds = lines.map((line) => line.itemId)
    // Locked in the same order as addStockEntries does, so prices and stock stay the same until this is saved
    const items = await tx.select({ id: itemTable.id, name: itemTable.name, unit: itemTable.unit, price: itemTable.price, cost: itemTable.cost, hasStock: itemTable.hasStock }).from(itemTable)
        .where(and(inArray(itemTable.id, itemIds), itemFilter)).orderBy(asc(itemTable.id)).for(takesStock ? 'update' : 'key share')
    // These only change together with their item, which is locked when it is sold
    const itemUnits = await tx.select().from(itemUnitTable).where(inArray(itemUnitTable.itemId, itemIds))
    const sold = lines.map((line) => {
        const item = items.find((item) => item.id === line.itemId)
        if(!item) throw new SaleError(saleChangedMessage)
        const isOwnUnit = line.unit === undefined || line.unit === item.unit
        const option = isOwnUnit ? { unit: item.unit, size: ownSize, price: item.price } : itemUnits.find((other) => other.itemId === item.id && other.unit === line.unit)
        // Without a price it is only for buying. The own unit can still be sold when someone types what it costs.
        if(!option || (option.price === null && !(canSetPrice && isOwnUnit))) throw new SaleError(saleChangedMessage)
        if(!canSetPrice && toCents(option.price!) !== toCents(line.price)) throw new SaleError(saleChangedMessage)
        // A box that holds more or less than the user saw takes something else from the stock, also for the same price
        if(line.size !== undefined && toThousandths(option.size) !== toThousandths(line.size)) throw new SaleError(saleChangedMessage)
        const ownQuantity = toOwnQuantity(line.quantity, option.size)
        if(ownQuantity === null) throw new SaleError(`${item.name}: ${inexactMessage(line.quantity, option.unit, item.unit)}`)
        return { ...item, unit: option.unit, unitSize: option.size, price: line.price, quantity: line.quantity, ownQuantity, cents: lineCents(line.quantity, line.price)! }
    })

    const tax = await selectTax(tx)
    return { sold, tax, ...addTax(sold.reduce((sum, line) => sum + line.cents, BigInt(0)), tax) }
}

// Nobody asks for something else than the screen said. Without JavaScript it couldn't say so before. Undefined when it is right.
export function findAmountProblem({ total, taxAmount }: { total: bigint, taxAmount: bigint }, shown: { total: string, taxAmount: string }, currency: Currency, button = 'Submit'){
    const toMessage = (name: string, cents: bigint) => `The ${name} is ${formatAmount(formatCents(cents), currency)}. Check it, and press ${button} again.`
    if(total !== toCents(shown.total)) return toMessage('total', total)
    // A tax that is included in the prices can change without changing the total
    return taxAmount === toCents(shown.taxAmount) ? undefined : toMessage('tax', taxAmount)
}

type SavedLine = { itemId: number, unit: Unit, quantity: string, price: string }

// Whether what was saved already is what was sent now
export const hasSameLines = (saved: SavedLine[], lines: NewSaleLine[]) => saved.length === lines.length && lines.every((line) => saved.some(({ itemId, unit, quantity, price }) => (
    itemId === line.itemId && (line.unit === undefined || unit === line.unit) && toThousandths(quantity) === toThousandths(line.quantity) && toCents(price) === toCents(line.price)
)))

type PreparedSale = { sold: Awaited<ReturnType<typeof prepareSale>>['sold'], tax: Tax, total: bigint, taxAmount: bigint }

type SaleValues = Pick<typeof saleTable.$inferInsert, 'checkoutKey' | 'locationId' | 'customerId' | 'date' | 'received' | 'shiftId'> & { createdById: number }

// Saves the sale with its lines, and takes them out of the stock. Gives the id of the sale.
export async function insertSale(tx: Transaction, { sold, tax, total, taxAmount }: PreparedSale, values: SaleValues){
    const { locationId, date, createdById } = values
    const [{ id }] = await tx.insert(saleTable).values({
        ...values, total: formatCents(total), taxMode: tax.mode, taxName: tax.name, taxRate: tax.rate, taxAmount: formatCents(taxAmount)
    }).returning({ id: saleTable.id })
    await tx.insert(saleLineTable).values(sold.map((line, position) => ({ saleId: id, itemId: line.id, name: line.name, unit: line.unit, unitSize: line.unitSize, price: line.price, cost: line.hasStock ? null : line.cost, quantity: line.quantity, position })))
    // Services can be sold too, but have no stock
    await addStockEntries(tx, sold.filter((line) => line.hasStock).map((line) => ({
        itemId: line.id, locationId, type: 'sale' as const, quantity: `-${line.ownQuantity}`, date, reason: `Sale #${id}`, saleId: id, createdById
    })))
    return id
}

// Whether this customer exists. Locked, so they can't be deleted until this is saved.
export async function lockCustomer(tx: Transaction, customerId: number){
    const [customer] = await tx.select({ id: customerTable.id }).from(customerTable).where(eq(customerTable.id, customerId)).for('key share')
    return customer !== undefined
}
