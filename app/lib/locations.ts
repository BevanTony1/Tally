import 'server-only'
import { asc, eq, inArray } from 'drizzle-orm'
import { locationTable } from '@/db/schema'
import type { Transaction } from './dal'
import { StockError } from './stock'

// The location an action is about, locked so it can't be deleted until the transaction is done. Pass null when none was
// chosen: with one location there is nothing to choose, so the forms don't ask for it. Throws a StockError when there is no answer.
export async function findLocation(tx: Transaction, locationId: number | null){
    const locations = await tx.select({ id: locationTable.id, name: locationTable.name }).from(locationTable)
        .where(locationId === null ? undefined : eq(locationTable.id, locationId)).orderBy(asc(locationTable.id)).limit(2).for('key share')
    if(locations.length === 1) return locations[0]
    throw new StockError(locationId === null ? 'Choose a location' : 'This location no longer exists, choose another one')
}

// Both ends of a transfer. Locked in the same order as deleting a location does, so they can't wait for each other forever.
export async function lockLocations(tx: Transaction, locationIds: number[]){
    const locations = await tx.select({ id: locationTable.id }).from(locationTable).where(inArray(locationTable.id, locationIds)).orderBy(asc(locationTable.id)).for('key share')
    if(locations.length < new Set(locationIds).size) throw new StockError('This location no longer exists, choose another one')
}
