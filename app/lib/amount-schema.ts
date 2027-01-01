import * as z from 'zod'
import { formatCents, toCents } from './amounts'

// An amount that was typed in a form. Saved with two decimals, however it was typed.
export const amountSchema = (emptyMessage: string) => z.string().trim().min(1, emptyMessage).regex(/^\d{1,12}(\.\d{1,2})?$/, 'Must be a number like 500 or 500.50').transform((amount) => formatCents(toCents(amount)!))

export const positiveAmountSchema = amountSchema('Amount is required').refine((amount) => Number(amount) > 0, 'Amount must be more than 0')
