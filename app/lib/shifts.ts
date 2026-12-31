import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { cashMovementTable, returnTable, saleTable, shiftTable } from '@/db/schema'
import type { db } from '@/db/index'
import type { Transaction } from './dal'
import type { PaymentMethod } from './sale-options'

// The open shift of a cashier. Pass isLocked in a transaction that saves something for it, so it can't be closed until that is done.
export async function selectOpenShift(tx: Transaction | typeof db, userId: number, isLocked = false){
    const query = tx.select({ id: shiftTable.id, locationId: shiftTable.locationId, openedAt: shiftTable.createdAt }).from(shiftTable)
        .where(and(eq(shiftTable.createdById, userId), isNull(shiftTable.closedAt))).limit(1)
    const [shift] = await (isLocked ? query.for('share') : query)
    return shift
}

// Everything that counts for a shift. What is expected in the drawer is only about cash.
export async function selectShiftTotals(tx: Transaction | typeof db, shiftId: number){
    const sold = (method: PaymentMethod) => sql`(select coalesce(sum(s.total), 0) from ${saleTable} s where s.shift_id = "shifts"."id" and s.payment_method = ${method})`
    const refunded = (method: PaymentMethod) => sql`(select coalesce(sum(r.total), 0) from ${returnTable} r where r.shift_id = "shifts"."id" and r.refund_method = ${method})`
    const moved = (sign: 1 | -1) => sql`(select coalesce(sum(abs(m.amount)), 0) from ${cashMovementTable} m where m.shift_id = "shifts"."id" and sign(m.amount) = ${sql.raw(String(sign))})`
    const text = (amount: ReturnType<typeof sql>) => sql<string>`(${amount})::numeric(30, 2)::text`
    const [totals] = await tx.select({
        saleCount: sql<number>`(select count(*)::int from ${saleTable} s where s.shift_id = "shifts"."id")`,
        cashSales: text(sold('cash')), cardSales: text(sold('card')), ewalletSales: text(sold('ewallet')),
        cashRefunds: text(refunded('cash')), cardRefunds: text(refunded('card')), ewalletRefunds: text(refunded('ewallet')),
        cashIn: text(moved(1)), cashOut: text(moved(-1)),
        expected: text(sql`${shiftTable.startingAmount} + ${sold('cash')} - ${refunded('cash')} + ${moved(1)} - ${moved(-1)}`)
    }).from(shiftTable).where(eq(shiftTable.id, shiftId))
    return totals
}
