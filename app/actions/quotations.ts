'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { quotationLineTable, quotationTable } from '@/db/schema'
import { formatCents } from '@/app/lib/amounts'
import { getCompany } from '@/app/lib/company'
import { quotableItem, verifyPageAccess } from '@/app/lib/dal'
import { quotationRoute, type QuotationValues } from '@/app/lib/quotation-options'
import { lockQuotation } from '@/app/lib/quotations'
import { idTextSchema, noteSchema, parseSaleLines, readNote, saleLinesSchema, toErrors, type FormErrors } from '@/app/lib/sale-line-schemas'
import { findAmountProblem, hasSameLines, lockCustomer, prepareSale, SaleError } from '@/app/lib/sales'
import { dateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const goneMessage = 'This quotation no longer exists'

const quotationSchema = z.object({
    quotationKey: z.uuid(),
    customerId: idTextSchema('Choose a customer'),
    date: dateSchema,
    // Empty isn't today here
    validUntil: z.string().min(1, 'Choose until when it is valid').pipe(dateSchema),
    note: noteSchema,
    lines: saleLinesSchema
}).refine((quotation) => quotation.validUntil >= quotation.date, { path: ['validUntil'], message: 'Valid until can\'t be before the quotation date' })

export type QuotationFormState = { message?: string, errors?: FormErrors<QuotationValues>, inputs: QuotationValues } | null

// Creates one when quotationId is null. Takes nothing out of the stock.
export async function saveQuotation(quotationId: number | null, prevState: QuotationFormState, formData: FormData): Promise<QuotationFormState> {
    const { userId, itemFilter } = await verifyPageAccess(quotationRoute, quotationId === null ? 'canCreate' : 'canEdit')

    const getText = (name: string) => String(formData.get(name) ?? '')
    const lineInputs = parseSaleLines(formData.get('lines'))
    const inputs: QuotationValues = {
        quotationKey: getText('quotationKey'), customerId: getText('customerId'), date: getText('date'), validUntil: getText('validUntil'), note: readNote(formData), lines: lineInputs ?? []
    }
    const parsedId = idSchema.nullable().safeParse(quotationId)
    if(!parsedId.success || !lineInputs) return { message: 'Could not save', inputs }
    const parsedData = quotationSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors = toErrors<QuotationValues>(parsedData.error)
        return { message: errors.quotationKey ? 'Could not save' : undefined, errors, inputs }
    }

    const id = parsedId.data
    const { quotationKey, lines, ...values } = parsedData.data
    const { currency } = await getCompany()
    let result: { savedId: number, toast: string } | { message?: string, errors?: FormErrors<QuotationValues> }
    try {
        result = await db.transaction(async (tx): Promise<typeof result> => {
            if(id === null){
                // The same form can arrive twice, when the answer to the first one got lost. The second one waits here for the first.
                await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${quotationKey}, 0))`)
                const [earlier] = await tx.select().from(quotationTable).where(eq(quotationTable.quotationKey, quotationKey)).limit(1)
                if(earlier){
                    if(earlier.createdById !== userId) return { message: 'Could not save. Reload the page and try again.' }
                    const saved = await tx.select().from(quotationLineTable).where(eq(quotationLineTable.quotationId, earlier.id))
                    const isSame = earlier.customerId === values.customerId && earlier.date === values.date && earlier.validUntil === values.validUntil && earlier.note === values.note && hasSameLines(saved, lines)
                    // Changed after sending it, so don't pretend that this was saved
                    return { savedId: earlier.id, toast: isSame ? 'Quotation added' : 'This quotation was added already, without your last changes' }
                }
            } else {
                const quotation = await lockQuotation(tx, id)
                if(!quotation) return { message: goneMessage }
                if(quotation.invoiceId !== null) return { message: `Invoice #${quotation.invoiceId} was made from this quotation, so it can't be changed anymore` }
            }

            if(!await lockCustomer(tx, values.customerId)) return { errors: { customerId: 'This customer no longer exists' } }
            const prepared = await prepareSale(tx, { lines, itemFilter: quotableItem(itemFilter, id), canSetPrice: true, takesStock: false })
            const problem = findAmountProblem(prepared, { total: getText('total'), taxAmount: getText('taxAmount') }, currency, id === null ? 'Submit' : 'Save')
            if(problem) return { message: problem }

            const { sold, tax, total, taxAmount } = prepared
            const row = { ...values, total: formatCents(total), taxMode: tax.mode, taxName: tax.name, taxRate: tax.rate, taxAmount: formatCents(taxAmount) }
            let savedId = id
            if(savedId === null){
                const [added] = await tx.insert(quotationTable).values({ ...row, quotationKey, createdById: userId }).returning({ id: quotationTable.id })
                savedId = added.id
            } else {
                await tx.update(quotationTable).set(row).where(eq(quotationTable.id, savedId))
                // Nothing refers to the lines
                await tx.delete(quotationLineTable).where(eq(quotationLineTable.quotationId, savedId))
            }
            const newId = savedId
            await tx.insert(quotationLineTable).values(sold.map((line, position) => ({ quotationId: newId, itemId: line.id, name: line.name, unit: line.unit, unitSize: line.unitSize, price: line.price, quantity: line.quantity, position })))
            return { savedId, toast: id === null ? 'Quotation added' : 'Quotation saved' }
        })
    } catch (error) {
        if(!(error instanceof SaleError)) throw error
        result = { message: error.message }
    }

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if(!('savedId' in result)) return { ...result, inputs }
    await setToast(result.toast)
    redirect(`${quotationRoute}/${result.savedId}`)
}

// Not once it was invoiced, because then it is history
export async function deleteQuotation(quotationId: number): Promise<void> {
    await verifyPageAccess(quotationRoute, 'canDelete')

    const id = idSchema.parse(quotationId)
    const invoiceId = await db.transaction(async (tx) => {
        const quotation = await lockQuotation(tx, id)
        if(quotation?.invoiceId === null) await tx.delete(quotationTable).where(eq(quotationTable.id, id))
        return quotation?.invoiceId ?? null
    })
    revalidatePath('/', 'layout')
    if(invoiceId !== null){
        // Stays on the quotation
        await setToast(`Invoice #${invoiceId} was made from this quotation, so it can't be deleted`)
        return
    }
    await setToast('Quotation deleted')
    redirect(quotationRoute)
}
