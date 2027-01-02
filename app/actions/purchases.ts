'use server'

import * as z from 'zod'
import { and, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { itemTable, itemUnitTable, purchaseOrderLineTable, purchaseOrderTable, supplierTable } from '@/db/schema'
import { selectApprovalAmount } from '@/app/lib/accounting'
import { findApprovalProblem, needsApproval } from '@/app/lib/approval-options'
import { isSuperAdmin, orderableItem, selectOrderLines, verifyPageAccess, type Transaction } from '@/app/lib/dal'
import { unitNames, units } from '@/app/lib/item-options'
import { maxReasonLength, orderStatusChanges, orderTotal, type OrderStatus, type OrderStatusChange, type OrderValues } from '@/app/lib/purchase-options'
import { dateSchema, quantitySchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'
import { inexactMessage, ownSize, toOwnCost, toOwnQuantity } from '@/app/lib/unit-options'

const idSchema = z.int().positive().max(2147483647)
const idTextSchema = (message: string) => z.string().regex(/^[1-9]\d{0,8}$/, message).transform(Number)

// What the form sent, before checking what is in it
const lineInputsSchema = z.array(z.object({ itemId: z.string().max(20), unit: z.string().max(50).default(''), quantity: z.string().max(50), cost: z.string().max(50) })).max(500)

const orderSchema = z.object({
    supplierId: idTextSchema('Choose a supplier'),
    orderDate: dateSchema,
    expectedDate: z.string().transform((date) => date || null).pipe(dateSchema.nullable()),
    notes: z.string().trim().max(5000, 'Notes are too long'),
    lines: z.array(z.object({
        itemId: idTextSchema('Choose an item'),
        unit: z.string().transform((unit) => unit || null).pipe(z.enum(unitNames, 'Choose a unit').nullable()),
        quantity: quantitySchema,
        cost: z.string().trim().min(1, 'Cost is required').regex(/^\d{1,10}(\.\d{1,2})?$/, 'Cost must be a number like 12.50')
    })).min(1, 'Add at least one item').refine((lines) => new Set(lines.map((line) => line.itemId)).size === lines.length, 'The same item is in here twice')
}).refine((order) => order.expectedDate === null || order.expectedDate >= order.orderDate, { path: ['expectedDate'], message: 'Expected date can\'t be before the order date' })

export type OrderFormState = {
    message?: string
    errors?: { [Key in keyof OrderValues]?: string }
    inputs: OrderValues
} | null

function parseLines(text: FormDataEntryValue | null){
    try {
        return lineInputsSchema.safeParse(JSON.parse(String(text))).data
    } catch {
        return undefined
    }
}

// Creates a draft when orderId is null
export async function saveOrder(orderId: number | null, prevState: OrderFormState, formData: FormData): Promise<OrderFormState> {
    const { userId, itemFilter } = await verifyPageAccess('/purchase', orderId === null ? 'canCreate' : 'canEdit')

    const lineInputs = parseLines(formData.get('lines'))
    const inputs = {
        supplierId: String(formData.get('supplierId') ?? ''),
        orderDate: String(formData.get('orderDate') ?? ''),
        expectedDate: String(formData.get('expectedDate') ?? ''),
        // Forms send line breaks as \r\n
        notes: String(formData.get('notes') ?? '').replaceAll('\r\n', '\n'),
        lines: lineInputs ?? []
    }
    const parsedId = idSchema.nullable().safeParse(orderId)
    if(!parsedId.success || !lineInputs){
        return { message: 'Could not save', inputs }
    }
    const parsedData = orderSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors: { [Key in keyof OrderValues]?: string } = {}
        for(const { path: [field, index], message } of parsedData.error.issues){
            // Only the first problem of each input, and for lines which one it is about
            errors[field as keyof OrderValues] ??= typeof index === 'number' ? `Line ${index + 1}: ${message}` : message
        }
        return { errors, inputs }
    }

    const { lines, ...values } = parsedData.data
    const orderableItems = orderableItem(itemFilter, parsedId.data)
    const result = await db.transaction(async (tx) => {
        // Locked, so none of them is deleted before this is saved
        const [supplier] = await tx.select({ id: supplierTable.id }).from(supplierTable).where(eq(supplierTable.id, values.supplierId)).for('key share')
        if(!supplier) return { errors: { supplierId: 'This supplier no longer exists' } }

        let id = parsedId.data
        if(id !== null){
            const [order] = await tx.select({ status: purchaseOrderTable.status }).from(purchaseOrderTable).where(eq(purchaseOrderTable.id, id)).for('update')
            if(!order) return { message: 'This order no longer exists' }
            if(order.status !== 'draft') return { message: 'This order is not a draft anymore, so it can\'t be changed' }
        }
        const items = await tx.select({ id: itemTable.id, unit: itemTable.unit }).from(itemTable).where(and(inArray(itemTable.id, lines.map((line) => line.itemId)), orderableItems)).for('key share')
        const missing = lines.findIndex((line) => !items.some((item) => item.id === line.itemId))
        if(missing !== -1) return { errors: { lines: `Line ${missing + 1}: This item no longer exists` } }
        const itemUnits = await tx.select({ itemId: itemUnitTable.itemId, unit: itemUnitTable.unit, size: itemUnitTable.size }).from(itemUnitTable).where(inArray(itemUnitTable.itemId, items.map((item) => item.id)))
        const savedLines: (Omit<typeof purchaseOrderLineTable.$inferInsert, 'orderId'>)[] = []
        for(const [position, line] of lines.entries()){
            const ownUnit = items.find((item) => item.id === line.itemId)!.unit
            const unit = line.unit === ownUnit ? null : line.unit
            // The size of today, so changing it later doesn't change this order
            const unitSize = unit === null ? ownSize : itemUnits.find((other) => other.itemId === line.itemId && other.unit === unit)?.size
            const problem = unitSize === undefined ? `This item has no ${units[unit!].label} anymore`
                : toOwnQuantity(line.quantity, unitSize) === null ? inexactMessage(line.quantity, unit ?? ownUnit, ownUnit)
                : toOwnCost(line.cost, unitSize) === null ? 'Cost is too high' : undefined
            if(problem) return { errors: { lines: `Line ${position + 1}: ${problem}` } }
            savedLines.push({ ...line, unit, unitSize, position })
        }

        if(id === null){
            const [order] = await tx.insert(purchaseOrderTable).values({ ...values, createdById: userId }).returning({ id: purchaseOrderTable.id })
            id = order.id
        } else {
            await tx.update(purchaseOrderTable).set(values).where(eq(purchaseOrderTable.id, id))
            // Nothing refers to the lines of a draft
            await tx.delete(purchaseOrderLineTable).where(eq(purchaseOrderLineTable.orderId, id))
        }
        const savedId = id
        await tx.insert(purchaseOrderLineTable).values(savedLines.map((line) => ({ ...line, orderId: savedId })))
        return { savedId }
    })
    if(!('savedId' in result)) return { ...result, inputs }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Purchase order created' : 'Purchase order saved')
    // To place the order from there
    redirect(`/purchase/${result.savedId}`)
}

export async function changeOrderStatus(orderId: number, status: OrderStatusChange): Promise<void> {
    await verifyPageAccess('/purchase', 'canEdit')

    const id = idSchema.parse(orderId)
    const newStatus = z.enum(Object.keys(orderStatusChanges) as OrderStatusChange[]).parse(status)
    const { from, message }: { from: OrderStatus[], message: string } = orderStatusChanges[newStatus]
    // Someone else can have changed it meanwhile
    const updated = await db.update(purchaseOrderTable).set(newStatus === 'draft' ? { status: newStatus, ...noApproval } : { status: newStatus })
        .where(and(eq(purchaseOrderTable.id, id), inArray(purchaseOrderTable.status, from))).returning({ id: purchaseOrderTable.id })
    revalidatePath('/', 'layout')
    await setToast(updated.length > 0 ? message : changedMessage)
}

const changedMessage = 'This order was changed meanwhile, so nothing was done'

// An approval is only for the order as it was, so a draft has none
const noApproval = { submittedById: null, submittedAt: null, approvedById: null, approvedAt: null }

// Places a draft, or sends it for approval when it costs more than the amount in Accounting Settings
export async function placeOrder(orderId: number): Promise<void> {
    const { userId } = await verifyPageAccess('/purchase', 'canEdit')

    const id = idSchema.parse(orderId)
    const message = await db.transaction(async (tx) => {
        // Locked, so the lines stay the same until this is saved
        const [order] = await tx.select({ status: purchaseOrderTable.status }).from(purchaseOrderTable).where(eq(purchaseOrderTable.id, id)).for('update')
        if(order?.status !== 'draft') return changedMessage
        const mustWait = needsApproval(orderTotal(await selectOrderLines(tx, [id])), await selectApprovalAmount(tx))
        await tx.update(purchaseOrderTable).set({
            ...noApproval, rejectionReason: '',
            ...(mustWait ? { status: 'waiting' as const, submittedById: userId, submittedAt: new Date() } : { status: 'ordered' as const })
        }).where(eq(purchaseOrderTable.id, id))
        return mustWait ? 'Order sent for approval' : 'Order placed'
    })
    revalidatePath('/', 'layout')
    await setToast(message)
}

// Locks an order that waits for approval, or gives nothing when it isn't the version that was on screen anymore.
// It can't be changed while it waits, so the moment it was sent tells which version it is.
async function lockWaitingOrder(tx: Transaction, orderId: number, submittedAt: string){
    const [order] = await tx.select({ status: purchaseOrderTable.status, createdById: purchaseOrderTable.createdById, submittedById: purchaseOrderTable.submittedById, submittedAt: purchaseOrderTable.submittedAt })
        .from(purchaseOrderTable).where(eq(purchaseOrderTable.id, orderId)).for('update')
    return order?.status === 'waiting' && order.submittedAt?.toISOString() === submittedAt ? order : undefined
}

// Also places it
export async function approveOrder(orderId: number, submittedAt: string): Promise<void> {
    const { userId } = await verifyPageAccess('/purchase', 'canApprove')

    const id = idSchema.parse(orderId)
    const sentAt = z.iso.datetime().parse(submittedAt)
    const isAdmin = await isSuperAdmin()
    const message = await db.transaction(async (tx) => {
        const order = await lockWaitingOrder(tx, id, sentAt)
        if(!order) return changedMessage
        const problem = isAdmin ? null : findApprovalProblem(order, userId)
        if(problem) return problem
        await tx.update(purchaseOrderTable).set({ status: 'ordered', approvedById: userId, approvedAt: new Date() }).where(eq(purchaseOrderTable.id, id))
        return 'Order approved and placed'
    })
    revalidatePath('/', 'layout')
    await setToast(message)
}

// Makes it a draft again, with the reason on it
export async function rejectOrder(orderId: number, submittedAt: string, reason: string): Promise<void> {
    await verifyPageAccess('/purchase', 'canApprove')

    const id = idSchema.parse(orderId)
    const sentAt = z.iso.datetime().parse(submittedAt)
    const rejectionReason = z.string().trim().min(1).max(maxReasonLength).parse(reason)
    const message = await db.transaction(async (tx) => {
        if(!await lockWaitingOrder(tx, id, sentAt)) return changedMessage
        await tx.update(purchaseOrderTable).set({ status: 'draft', ...noApproval, rejectionReason }).where(eq(purchaseOrderTable.id, id))
        return 'Order rejected, it is a draft again'
    })
    revalidatePath('/', 'layout')
    await setToast(message)
}

// Only drafts, because the others are history
export async function deleteOrder(orderId: number): Promise<void> {
    await verifyPageAccess('/purchase', 'canDelete')

    const deleted = await db.delete(purchaseOrderTable).where(and(eq(purchaseOrderTable.id, idSchema.parse(orderId)), eq(purchaseOrderTable.status, 'draft'))).returning({ id: purchaseOrderTable.id })
    revalidatePath('/', 'layout')
    if(deleted.length > 0) await setToast('Purchase order deleted')
    redirect('/purchase')
}
