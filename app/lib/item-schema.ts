import * as z from 'zod'
import { maxBarcodes } from './barcode-options'
import { unitNames } from './item-options'
import { locationIdSchema } from './location-options'
import { isPositive, optionalQuantitySchema } from './stock-schemas'

export const costSchema = z.string().trim().regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Cost must be a number like 12.50').transform((cost) => cost || null)

const priceSchema = z.string().trim().regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Price must be a number like 12.50').transform((price) => price || null)

// The other units of an item, which the form sends by themselves
export const itemUnitsSchema = z.array(z.object({
    unit: z.enum(unitNames, 'Choose a unit'),
    size: z.string().trim().min(1, 'Fill in how many are in one').regex(/^\d{1,10}(\.\d{1,3})?$/, 'How many are in one must be a number like 12 or 2.5').refine(isPositive, 'How many are in one must be more than 0'),
    price: priceSchema
})).max(unitNames.length)

// The barcodes of an item, which the form sends by themselves too
export const itemBarcodesSchema = z.array(z.object({
    // In capitals like the SKU, because a scan looks for both
    code: z.string().trim().toUpperCase().min(1, 'Scan or type the barcode').max(64, 'Barcode is too long').refine((code) => !/[\u0000-\u001f]/.test(code), 'Barcode has a character that can\'t be saved'),
    unit: z.enum(unitNames).or(z.literal('')).transform((unit) => unit || null)
})).max(maxBarcodes, `An item can have at most ${maxBarcodes} barcodes`)

// What has to be right about an item, for the form and for importing a file
export const itemSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    // In capitals, so the same code typed differently is still the same
    sku: z.string().trim().toUpperCase().min(1, 'SKU is required').max(64, 'SKU is too long'),
    unit: z.enum(unitNames, 'Choose a unit'),
    category: z.string().trim().max(255, 'Category is too long'),
    price: priceSchema,
    cost: costSchema,
    // A checkbox is only sent when it is checked
    hasStock: z.literal('on').optional().transform((hasStock) => hasStock === 'on'),
    // Nothing is less than 0, so that is the same as none
    minimumStock: optionalQuantitySchema.transform((quantity) => isPositive(quantity) ? quantity : null),
    openingStock: optionalQuantitySchema,
    locationId: locationIdSchema,
    description: z.string().trim().max(5000, 'Description is too long')
})
