import { divideRounded, formatCents, formatThousandths, toCents, toThousandths } from './amounts'
import { units, type Unit } from './item-options'

// Another unit an item is bought or sold in. Stock is always kept in the own unit of the item.
export type ItemUnit = {
    unit: Unit
    // How many of the own unit are in one
    size: string
    // For one of these. Empty when it is only for buying.
    price: string | null
}

// The size of the own unit
export const ownSize = '1'

const thousand = BigInt(1000)
// What fits in the columns for quantities and costs
const maxWhole = BigInt(10) ** BigInt(10)

// How many of the own unit a quantity is. Null when that can't be written exactly, like 0.333 of something that is 0.5, or is too much to save.
export function toOwnQuantity(quantity: string, size: string){
    const quantityThousandths = toThousandths(quantity)
    const sizeThousandths = toThousandths(size)
    if(quantityThousandths === null || sizeThousandths === null) return null
    const product = quantityThousandths * sizeThousandths
    if(product % thousand !== BigInt(0) || product / thousand >= maxWhole * thousand) return null
    return formatThousandths(product / thousand)
}

export const inexactMessage = (quantity: string, unit: Unit, ownUnit: Unit) => `${quantity} ${units[unit].label} can't be counted exactly in ${units[ownUnit].label}`

// What one of the own unit costs, when a bigger or smaller unit costs this. Null when it is too much to save.
// exact has 6 decimals, because a box of 12 for 100.00 is 8.333333 each. rounded is for the item itself.
export function toOwnCost(cost: string, size: string){
    const cents = toCents(cost)
    const sizeThousandths = toThousandths(size)
    if(cents === null || sizeThousandths === null || sizeThousandths === BigInt(0)) return null
    const rounded = divideRounded(cents * thousand, sizeThousandths)
    if(rounded >= maxWhole * BigInt(100)) return null
    const millionths = String(divideRounded(cents * thousand * BigInt(10000), sizeThousandths)).padStart(7, '0')
    return { exact: `${millionths.slice(0, -6)}.${millionths.slice(-6)}`, rounded: formatCents(rounded) }
}

// Like "12 Piece", or nothing for the own unit
export const sizeText = (size: string, ownUnit: Unit) => size === ownSize ? null : `${size} ${units[ownUnit].label}`

type Sellable = { unit: Unit, price: string | null, units: ItemUnit[] }

// The units an item can be sold in, the own one first. Only those with a price.
export const getSellUnits = ({ unit, price, units }: Sellable) => [{ unit, size: ownSize, price }, ...units].flatMap((option) => option.price === null ? [] : [{ ...option, price: option.price }])

export type SellUnit = ReturnType<typeof getSellUnits>[number]
