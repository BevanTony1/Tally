import * as z from 'zod'
import { quantityPrefix } from './purchase-options'

// Quantities are text, because numbers can't hold every amount exactly
const quantityPattern = /^\d{1,10}(\.\d{1,3})?$/
const quantityMessage = 'Quantity must be a number like 12 or 2.5'

export const isPositive = (quantity: string) => Number(quantity) > 0

export const quantitySchema = z.string().trim().min(1, 'Quantity is required').regex(quantityPattern, quantityMessage).refine(isPositive, 'Quantity must be more than 0')

// Empty counts as none
export const optionalQuantitySchema = z.string().trim().transform((quantity) => quantity || '0').pipe(z.string().regex(quantityPattern, quantityMessage))

// A quantity for each line, by its id. At least one has to be filled in, or it shows the message.
export const someQuantitySchema = (message: string) => z.record(z.string(), optionalQuantitySchema).refine((quantities) => Object.values(quantities).some(isPositive), message)

// What a form sent, by the id of the line
const quantityInputsSchema = z.record(z.string().regex(/^[1-9]\d{0,8}$/), z.string().max(50)).refine((quantities) => Object.keys(quantities).length <= 500)

// Each input sends its own value, so what is on the screen is what gets saved, also when the scripts aren't loaded yet
export function parseQuantityInputs(formData: FormData){
    const inputs = [...formData].filter(([name]) => name.startsWith(quantityPrefix)).map(([name, value]) => [name.slice(quantityPrefix.length), value])
    return quantityInputsSchema.safeParse(Object.fromEntries(inputs)).data
}

// The day in UTC. Only for when the browser didn't send one, because it knows the time zone of the user.
export const getServerToday = () => new Date().toISOString().slice(0, 10)

// Empty is today
export const dateSchema = z.string().transform((date) => date || getServerToday()).pipe(
    // Postgres has no year 0
    z.iso.date('Date must be a date').refine((date) => !date.startsWith('0000'), 'Date must be a date')
)

// The day something happened. Nobody's time zone is more than a day ahead of UTC.
export const pastDateSchema = dateSchema.refine((date) => date <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10), 'Date can\'t be in the future')
