import 'server-only'
import { eq } from 'drizzle-orm'
import { invoiceTable, quotationTable } from '@/db/schema'
import type { Transaction } from './dal'

// Locks a quotation, so it is only changed, deleted or invoiced by one at a time. Undefined when it doesn't exist.
export async function lockQuotation(tx: Transaction, quotationId: number){
    const [quotation] = await tx.select({ customerId: quotationTable.customerId }).from(quotationTable).where(eq(quotationTable.id, quotationId)).for('update')
    if(!quotation) return undefined
    // After the lock, to see an invoice that was made while waiting for it
    const [invoice] = await tx.select({ id: invoiceTable.id }).from(invoiceTable).where(eq(invoiceTable.quotationId, quotationId)).limit(1)
    return { ...quotation, invoiceId: invoice?.id ?? null }
}
