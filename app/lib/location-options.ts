import * as z from 'zod'

export type LocationOption = { id: number, name: string }

// How much of an item there is, by the id of the location. A location without any can be missing.
export type StockByLocation = Record<string, string>

// With one location there is nothing to choose or to tell apart, so the screens leave it out
export const hasSeveralLocations = (locations: LocationOption[]) => locations.length > 1

// The id in a form, or null when it wasn't sent. The action then finds out whether there was something to choose.
export const locationIdSchema = z.string().regex(/^([1-9]\d{0,8})?$/, 'Choose a location').transform((id) => id === '' ? null : Number(id))
