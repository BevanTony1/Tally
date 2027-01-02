import 'server-only'
import { cache } from 'react'
import * as z from 'zod'
import { isNotNull, sql } from 'drizzle-orm'
import { db } from '@/db/index'
import { expenseTable, itemTable, purchaseOrderTable, saleTable, shiftTable } from '@/db/schema'
import { companyFieldKeys, companyRoute, currencyLabel, defaultCurrency, toCurrency, type Currency } from './company-options'
import { readSession, type Transaction } from './dal'
import type { DocumentData, Field } from './field-types'
import { readField, selectSettings } from './settings'

type Company = { name: string, logo: string | null, currency: Currency }

// What every screen needs, so everyone who is signed in gets it. The other details are only for roles that can open the page, and on receipts.
// Doesn't redirect when signed out, because the layout starts this for each page and the page itself does that.
export const getCompany = cache(async(): Promise<Company> => {
    const session = await readSession()
    const read = session?.user ? await selectSettings(db, companyRoute) : null
    const logo = read?.(companyFieldKeys.logo)
    return {
        name: String(read?.(companyFieldKeys.name) ?? ''),
        logo: typeof logo === 'string' ? logo : null,
        currency: toCurrency(read?.(companyFieldKeys.currency))
    }
})

const currencyLockedMessage = 'This can\'t be changed anymore, because there are items with a price, purchase orders, sales, shifts or expenses. Their amounts would get another currency.'

// Amounts are saved without their currency, so it has to stay the same once there are any
async function hasAmounts(tx: Transaction | typeof db){
    const { rows } = await tx.execute<{ found: boolean }>(sql`select
        exists(select 1 from ${itemTable} where ${isNotNull(itemTable.price)})
        or exists(select 1 from ${purchaseOrderTable})
        or exists(select 1 from ${saleTable})
        or exists(select 1 from ${shiftTable})
        or exists(select 1 from ${expenseTable}) as found`)
    return rows[0].found
}

// What the form starts with before it was ever saved
export function companyDefaults(fields: Field[]): DocumentData {
    const currency = readField(fields, {}, companyFieldKeys.currency)
    return currency ? { [currency.id]: currencyLabel(defaultCurrency) } : {}
}

// The fields that can't be changed anymore, by field id with the reason
export async function getLockedFields(fields: Field[]): Promise<Record<string, string>> {
    const currency = readField(fields, {}, companyFieldKeys.currency)
    return currency && await hasAmounts(db) ? { [currency.id]: currencyLockedMessage } : {}
}

// What is wrong with new settings, by field id. Pass the settings that were saved before.
export async function checkCompany(tx: Transaction, fields: Field[], data: DocumentData, saved: DocumentData = {}): Promise<Record<string, string>> {
    const errors: Record<string, string> = {}

    const email = readField(fields, data, companyFieldKeys.email)
    if(email && email.value !== null && !z.email().safeParse(email.value).success) errors[email.id] = 'Email must be like name@example.com'

    const currency = readField(fields, data, companyFieldKeys.currency)
    if(currency && toCurrency(currency.value) !== toCurrency(readField(fields, saved, companyFieldKeys.currency)?.value)){
        // Holds back new amounts until this is saved, and waits for the ones that are being saved now
        await tx.execute(sql`lock table ${itemTable}, ${purchaseOrderTable}, ${saleTable}, ${shiftTable}, ${expenseTable} in share mode`)
        if(await hasAmounts(tx)) errors[currency.id] = currencyLockedMessage
    }
    return errors
}
