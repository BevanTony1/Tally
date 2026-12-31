import 'server-only'
import type { db } from '@/db/index'
import type { Transaction } from './dal'
import type { DocumentData, Field } from './field-types'
import { readField, selectSettings } from './settings'
import { shiftRequiredKey } from './shift-options'
import { accountingRoute, checkTaxRate, noTax, taxFieldKeys, toTaxMode, type Tax } from './tax-options'

// How sales are taxed. No tax until Accounting Settings was filled in.
export async function selectTax(tx: Transaction | typeof db): Promise<Tax> {
    const read = await selectSettings(tx, accountingRoute)
    if(!read) return noTax

    const mode = toTaxMode(read(taxFieldKeys.mode))
    const rate = String(read(taxFieldKeys.rate) ?? '')
    if(mode === 'none') return noTax
    // Saving checks this, so it only happens when the settings were changed around it. Selling without the tax would be worse.
    if(checkTaxRate(rate)) throw new Error('The tax rate in Accounting Settings is not usable')
    return { mode, rate, name: String(read(taxFieldKeys.name) ?? '') }
}

// Whether selling needs an open shift. It doesn't until someone turns it on in Accounting Settings.
export async function selectNeedsShift(tx: Transaction | typeof db): Promise<boolean> {
    const read = await selectSettings(tx, accountingRoute)
    return read?.(shiftRequiredKey) === true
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
