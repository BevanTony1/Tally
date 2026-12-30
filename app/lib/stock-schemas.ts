import * as z from 'zod'

// Quantities are text, because numbers can't hold every amount exactly
const quantityPattern = /^\d{1,10}(\.\d{1,3})?$/
const quantityMessage = 'Quantity must be a number like 12 or 2.5'

export const isPositive = (quantity: string) => Number(quantity) > 0

export const quantitySchema = z.string().trim().min(1, 'Quantity is required').regex(quantityPattern, quantityMessage).refine(isPositive, 'Quantity must be more than 0')

// Empty counts as none
export const optionalQuantitySchema = z.string().trim().transform((quantity) => quantity || '0').pipe(z.string().regex(quantityPattern, quantityMessage))

// The day in UTC. Only for when the browser didn't send one, because it knows the time zone of the user.
export const getServerToday = () => new Date().toISOString().slice(0, 10)

// Empty is today
export const dateSchema = z.string().transform((date) => date || getServerToday()).pipe(
    // Postgres has no year 0
    z.iso.date('Date must be a date').refine((date) => !date.startsWith('0000'), 'Date must be a date')
)

// The day something happened. Nobody's time zone is more than a day ahead of UTC.
export const pastDateSchema = dateSchema.refine((date) => date <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10), 'Date can\'t be in the future')
