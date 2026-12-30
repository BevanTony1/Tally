import 'server-only'
import { and, asc, eq, isNotNull } from 'drizzle-orm'
import { documentTable, fieldTable, pagetable } from '@/db/schema'
import type { db } from '@/db/index'
import type { Transaction } from './dal'
import type { DocumentData, Field } from './field-types'
import { accountingRoute, checkTaxRate, noTax, taxFieldKeys, toTaxMode, type Tax } from './tax-options'

// The value of a field the app reads, or undefined when it isn't there
function readField(fields: Pick<Field, 'id' | 'key'>[], data: DocumentData, key: string){
    const field = fields.find((field) => field.key === key)
    return field && { id: field.id, value: data[field.id] ?? null }
}

// How sales are taxed. No tax until Accounting Settings was filled in.
export async function selectTax(tx: Transaction | typeof db): Promise<Tax> {
    const fields = await tx.select({ id: fieldTable.id, key: fieldTable.key }).from(fieldTable).innerJoin(pagetable, eq(fieldTable.pageId, pagetable.id))
        .where(and(eq(pagetable.route, accountingRoute), isNotNull(fieldTable.key)))
    const [document] = await tx.select({ data: documentTable.data }).from(documentTable).innerJoin(pagetable, eq(documentTable.pageId, pagetable.id))
        .where(eq(pagetable.route, accountingRoute)).orderBy(asc(documentTable.id)).limit(1)
    if(!document) return noTax

    const mode = toTaxMode(readField(fields, document.data, taxFieldKeys.mode)?.value)
    const rate = String(readField(fields, document.data, taxFieldKeys.rate)?.value ?? '')
    if(mode === 'none') return noTax
    // Saving checks this, so it only happens when the settings were changed around it. Selling without the tax would be worse.
    if(checkTaxRate(rate)) throw new Error('The tax rate in Accounting Settings is not usable')
    return { mode, rate, name: String(readField(fields, document.data, taxFieldKeys.name)?.value ?? '') }
}

// What is wrong with new settings, by field id
export function checkAccounting(fields: Field[], data: DocumentData): Record<string, string> {
    const rate = readField(fields, data, taxFieldKeys.rate)
    if(!rate) return {}
    if(rate.value === null){
        const mode = toTaxMode(readField(fields, data, taxFieldKeys.mode)?.value)
        return mode === 'none' ? {} : { [rate.id]: 'Tax rate is required when there is tax' }
    }
    const error = checkTaxRate(String(rate.value))
    return error ? { [rate.id]: error } : {}
}
