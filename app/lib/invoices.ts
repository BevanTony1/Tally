import 'server-only'
import { eq, sql } from 'drizzle-orm'
import type { db } from '@/db/index'
import { invoicePaymentTable, invoiceTable, returnLineTable, returnTable, saleLineTable, saleTable } from '@/db/schema'
import { billLeft } from './bill-options'
import type { Transaction } from './dal'
import { toBillAmounts } from './invoice-options'

// The money a customer got back with a return. Without a refund amount that is all of it.
export const returnRefunded = sql<string>`coalesce(${returnTable.refundAmount}, ${returnTable.total})::text`

// For a query of invoices with their sale
export const invoiceReturned = sql`(select coalesce(sum(r.total), 0.00) from ${returnTable} r where r.sale_id = "invoices"."sale_id")`
export const invoiceRefunded = sql`(select coalesce(sum(coalesce(r.refund_amount, r.total)), 0.00) from ${returnTable} r where r.sale_id = "invoices"."sale_id")`
export const invoicePaid = sql`(select coalesce(sum(p.amount), 0.00) from ${invoicePaymentTable} p where p.invoice_id = "invoices"."id")`
// Whether everything came back, also what was free
export const invoiceIsReturned = sql<boolean>`not exists (select 1 from ${saleLineTable} l where l.sale_id = "invoices"."sale_id" and l.quantity > (select coalesce(sum(b.quantity), 0) from ${returnLineTable} b where b.sale_line_id = l.id))`

// The invoice of a sale with what is left to pay, or undefined when it was paid at the counter. Lock the sale first to save something that depends on it.
export async function selectInvoiceOfSale(tx: Transaction | typeof db, saleId: number){
    const [invoice] = await tx.select({
        id: invoiceTable.id, total: saleTable.total,
        returned: sql<string>`${invoiceReturned}::text`, paid: sql<string>`${invoicePaid}::text`, refunded: sql<string>`${invoiceRefunded}::text`
    }).from(invoiceTable).innerJoin(saleTable, eq(invoiceTable.saleId, saleTable.id)).where(eq(invoiceTable.saleId, saleId)).limit(1)
    return invoice && { ...invoice, left: billLeft(toBillAmounts(invoice)) }
}

// Locks the sale of an invoice, which returns do too, so payments and returns wait for each other. Undefined when there is no such invoice.
export async function lockInvoice(tx: Transaction, invoiceId: number){
    const [found] = await tx.select({ saleId: invoiceTable.saleId }).from(invoiceTable).where(eq(invoiceTable.id, invoiceId)).limit(1)
    if(!found) return undefined
    const [sale] = await tx.select({ date: saleTable.date }).from(saleTable).where(eq(saleTable.id, found.saleId)).for('update')
    const invoice = await selectInvoiceOfSale(tx, found.saleId)
    return sale && invoice && { ...invoice, saleId: found.saleId, date: sale.date }
}
