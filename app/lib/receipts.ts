import 'server-only'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db/index'
import { customerTable, locationTable, returnTable, saleTable, userTable } from '@/db/schema'
import { formatCents, lineCents, toCents } from './amounts'
import { companyFieldKeys, companyRoute, toCurrency } from './company-options'
import { getInvoice, getLocationOptions, getPageAccess, getQuotation, getReturn, selectSaleLines, selectSalePayments, verifySession } from './dal'
import type { PrintableInvoice } from './invoice-options'
import { hasSeveralLocations } from './location-options'
import type { PrintableQuotation } from './quotation-options'
import type { Receipt, ReceiptType } from './receipt-options'
import { returnRoute } from './return-options'
import { toCashPart } from './sale-options'
import { selectSettings } from './settings'

// The top and the bottom of the paper. Whoever can print a receipt sees these, also without the Company Settings page.
export async function getPaper(location: { name: string, address: string }): Promise<Pick<Receipt, 'company' | 'currency' | 'location'>> {
    const [read, locations] = await Promise.all([selectSettings(db, companyRoute), getLocationOptions()])
    const readText = (key: string) => String(read?.(key) ?? '').trim()
    const isOneOfMore = hasSeveralLocations(locations)
    const logo = read?.(companyFieldKeys.logo)
    return {
        company: {
            name: readText(companyFieldKeys.name),
            logo: typeof logo === 'string' ? logo : null,
            // Where the customer was
            address: (isOneOfMore && location.address.trim()) || readText(companyFieldKeys.address),
            phone: readText(companyFieldKeys.phone),
            email: readText(companyFieldKeys.email),
            taxNumber: readText(companyFieldKeys.taxNumber),
            text: readText(companyFieldKeys.receiptText)
        },
        currency: toCurrency(read?.(companyFieldKeys.currency)),
        location: isOneOfMore ? location.name : null
    }
}

async function getSaleReceipt(saleId: number): Promise<Receipt | undefined> {
    const [{ userId }, saleAccess, posAccess] = await Promise.all([verifySession(), getPageAccess('/sale'), getPageAccess('/pos')])
    if(!saleAccess && !posAccess) return undefined

    const [sale] = await db.select({
        id: saleTable.id, date: saleTable.date, createdAt: saleTable.createdAt, total: saleTable.total, taxMode: saleTable.taxMode, taxName: saleTable.taxName, taxRate: saleTable.taxRate, taxAmount: saleTable.taxAmount,
        received: saleTable.received, customer: customerTable.name, cashier: userTable.name, location: { name: locationTable.name, address: locationTable.address }
    }).from(saleTable).innerJoin(locationTable, eq(saleTable.locationId, locationTable.id)).leftJoin(userTable, eq(saleTable.createdById, userTable.id)).leftJoin(customerTable, eq(saleTable.customerId, customerTable.id))
        // With only the POS, just what they sold themselves
        .where(and(eq(saleTable.id, saleId), saleAccess ? undefined : eq(saleTable.createdById, userId))).limit(1)
    if(!sale) return undefined

    const [lines, payments, paper] = await Promise.all([selectSaleLines(db, saleId), selectSalePayments(db, saleId), getPaper(sale.location)])
    // An invoice is printed on its own page
    if(payments.length === 0) return undefined
    const { createdAt, received, ...details } = sale
    return {
        ...details, ...paper, type: 'sale', saleId: null, takenOff: null, savedAt: createdAt.toISOString(),
        lines: lines.map(({ id, name, unit, quantity, price }) => ({ id, name, unit, quantity, price, amount: formatCents(lineCents(quantity, price)!) })),
        payments: payments.map(({ name, amount }) => ({ name, amount })),
        cash: toCashPart({ total: sale.total, received }, payments)
    }
}

async function getReturnReceipt(returnId: number): Promise<Receipt | undefined> {
    if(!await getPageAccess(returnRoute)) return undefined
    const [found, [saved]] = await Promise.all([
        getReturn(returnId),
        db.select({ createdAt: returnTable.createdAt, location: { name: locationTable.name, address: locationTable.address } }).from(returnTable).innerJoin(locationTable, eq(returnTable.locationId, locationTable.id)).where(eq(returnTable.id, returnId)).limit(1)
    ])
    if(!found || !saved) return undefined

    // Without the note and what went back in stock, because those are not for the customer
    const { id, saleId, date, customer, createdBy, total, taxMode, taxName, taxRate, taxAmount, refundedBy, refunded } = found
    const takenOff = toCents(total)! - toCents(refunded)!
    return {
        id, saleId, date, customer, total, taxMode, taxName, taxRate, taxAmount, ...await getPaper(saved.location), type: 'return', savedAt: saved.createdAt.toISOString(), cashier: createdBy, takenOff: takenOff > BigInt(0) ? formatCents(takenOff) : null,
        payments: takenOff > BigInt(0) && toCents(refunded) === BigInt(0) ? [] : [{ name: refundedBy, amount: refunded }],
        lines: found.lines.map(({ id, name, unit, quantity, price, amount }) => ({ id, name, unit, quantity, price, amount })),
        cash: null
    }
}

// Undefined when it doesn't exist and when this user can't print it
export const getReceipt = (type: ReceiptType, id: number) => type === 'sale' ? getSaleReceipt(id) : getReturnReceipt(id)

// Undefined when it doesn't exist. Only for who can open the Invoices page, which getInvoice checks.
export async function getPrintedInvoice(invoiceId: number): Promise<PrintableInvoice | undefined> {
    const invoice = await getInvoice(invoiceId)
    if(!invoice) return undefined
    const { id, date, dueDate, note, customer, customerDetails, total, taxMode, taxName, taxRate, taxAmount, returned, paid, refunded } = invoice
    return {
        ...await getPaper({ name: invoice.location, address: invoice.locationAddress }),
        id, date, dueDate, note, customer: { name: customer ?? '', address: customerDetails?.address ?? '', phone: customerDetails?.phone ?? '', email: customerDetails?.email ?? '' }, total, taxMode, taxName, taxRate, taxAmount, returned, paid, refunded,
        lines: invoice.lines.map(({ id, name, unit, quantity, price }) => ({ id, name, unit, quantity, price, amount: formatCents(lineCents(quantity, price)!) }))
    }
}

// The same for who can open the Quotations page. It isn't from a location, so it has the address of the company.
export async function getPrintedQuotation(quotationId: number): Promise<PrintableQuotation | undefined> {
    const quotation = await getQuotation(quotationId)
    if(!quotation) return undefined
    const { id, date, validUntil, note, customer, customerDetails, total, taxMode, taxName, taxRate, taxAmount } = quotation
    const { company, currency } = await getPaper({ name: '', address: '' })
    return {
        company, currency, id, date, validUntil, note, customer: { name: customer, address: customerDetails.address, phone: customerDetails.phone, email: customerDetails.email }, total, taxMode, taxName, taxRate, taxAmount,
        lines: quotation.lines.map(({ id, name, unit, quantity, price }) => ({ id, name, unit, quantity, price, amount: formatCents(lineCents(quantity, price)!) }))
    }
}
