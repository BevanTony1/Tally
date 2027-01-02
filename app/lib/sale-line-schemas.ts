import * as z from 'zod'
import { unitNames } from './item-options'
import { quantitySchema } from './stock-schemas'

// What the forms of invoices and quotations have in common

export const idTextSchema = (message: string) => z.string().regex(/^[1-9]\d{0,8}$/, message).transform(Number)

export const noteSchema = z.string().trim().max(5000, 'Note is too long')

// What the form sent, before checking what is in it
const lineInputsSchema = z.array(z.object({ itemId: z.string().max(20), unit: z.string().max(50), quantity: z.string().max(50), price: z.string().max(50), size: z.string().max(50).optional() })).max(500)

export const saleLinesSchema = z.array(z.object({
    itemId: idTextSchema('Choose an item'),
    unit: z.string().transform((unit) => unit || undefined).pipe(z.enum(unitNames, 'Choose a unit').optional()),
    size: z.string().regex(/^\d{1,11}(\.\d{1,3})?$/).optional(),
    quantity: quantitySchema,
    price: z.string().trim().min(1, 'Price is required').regex(/^\d{1,10}(\.\d{1,2})?$/, 'Price must be a number like 12.50')
})).min(1, 'Add at least one item').refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length, 'The same item is in here twice')

export function parseSaleLines(text: FormDataEntryValue | null){
    try {
        return lineInputsSchema.safeParse(JSON.parse(String(text))).data
    } catch {
        return undefined
    }
}

export type FormErrors<T> = { [Key in keyof T]?: string }

// Only the first problem of each input, and for lines which one it is about
export function toErrors<T>({ issues }: z.ZodError){
    const errors: FormErrors<T> = {}
    for(const { path: [field, index], message } of issues) errors[field as keyof T] ??= typeof index === 'number' ? `Line ${index + 1}: ${message}` : message
    return errors
}

// Forms send line breaks as \r\n
export const readNote = (formData: FormData) => String(formData.get('note') ?? '').replaceAll('\r\n', '\n')
