import 'server-only'
import { and, eq, isNull, ne, or, sql, type SQL } from 'drizzle-orm'
import { cashMovementTable, invoicePaymentTable, paymentMethodTable, returnTable, salePaymentTable, saleTable, shiftTable } from '@/db/schema'
import type { db } from '@/db/index'
import type { Transaction } from './dal'
import { methodOrder } from './payment-methods'
import { cashKey } from './payment-options'

// The open shift of a cashier. Pass isLocked in a transaction that saves something for it, so it can't be closed until that is done.
export async function selectOpenShift(tx: Transaction | typeof db, userId: number, isLocked = false){
    const query = tx.select({ id: shiftTable.id, locationId: shiftTable.locationId, openedAt: shiftTable.createdAt }).from(shiftTable)
        .where(and(eq(shiftTable.createdById, userId), isNull(shiftTable.closedAt))).limit(1)
    const [shift] = await (isLocked ? query.for('share') : query)
    return shift
}

// Everything that counts for a shift. What is expected in the drawer is only about cash.
export async function selectShiftTotals(tx: Transaction | typeof db, shiftId: number){
    // Empty when there were none
    const sold = (method: SQL) => sql`(select sum(p.amount) from ${salePaymentTable} p join ${saleTable} s on s.id = p.sale_id where s.shift_id = ${shiftId} and p.method = ${method})`
    const invoiced = (method: SQL) => sql`(select sum(p.amount) from ${invoicePaymentTable} p where p.shift_id = ${shiftId} and p.method = ${method})`
    // Less than the total when a part was taken off an invoice
    const refunded = (method: SQL) => sql`(select sum(coalesce(r.refund_amount, r.total)) from ${returnTable} r where r.shift_id = ${shiftId} and r.refund_method = ${method})`
    const cashSold = sql`coalesce(${sold(sql`${cashKey}`)}, 0)`
    const cashInvoiced = sql`coalesce(${invoiced(sql`${cashKey}`)}, 0)`
    const cashRefunded = sql`coalesce(${refunded(sql`${cashKey}`)}, 0)`
    const moved = (sign: 1 | -1) => sql`(select coalesce(sum(abs(m.amount)), 0) from ${cashMovementTable} m where m.shift_id = "shifts"."id" and sign(m.amount) = ${sql.raw(String(sign))})`
    const text = (amount: SQL) => sql<string>`(${amount})::numeric(30, 2)::text`
    const [totals] = await tx.select({
        saleCount: sql<number>`(select count(*)::int from ${saleTable} s where s.shift_id = "shifts"."id")`,
        cashSales: text(cashSold), cashInvoices: text(cashInvoiced), cashRefunds: text(cashRefunded),
        cashIn: text(moved(1)), cashOut: text(moved(-1)),
        expected: text(sql`${shiftTable.startingAmount} + ${cashSold} + ${cashInvoiced} - ${cashRefunded} + ${moved(1)} - ${moved(-1)}`)
    }).from(shiftTable).where(eq(shiftTable.id, shiftId))
    // The other ones that were used in this shift
    const key = sql`"payment_methods"."key"`
    const others = await tx.select({ key: paymentMethodTable.key, name: paymentMethodTable.name, sales: text(sql`coalesce(${sold(key)}, 0) + coalesce(${invoiced(key)}, 0)`), refunds: text(sql`coalesce(${refunded(key)}, 0)`) })
        .from(paymentMethodTable).where(and(ne(paymentMethodTable.key, cashKey), or(sql`${sold(key)} is not null`, sql`${invoiced(key)} is not null`, sql`${refunded(key)} is not null`))).orderBy(...methodOrder)
    return { ...totals, others }
}
