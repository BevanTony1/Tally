'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { cashMovementTable, shiftTable } from '@/db/schema'
import { formatAmount, formatCents, toCents } from '@/app/lib/amounts'
import { getCompany } from '@/app/lib/company'
import { verifyPageAccess, visibleShift } from '@/app/lib/dal'
import { locationIdSchema } from '@/app/lib/location-options'
import { findLocation } from '@/app/lib/locations'
import { shiftRoute } from '@/app/lib/shift-options'
import { selectOpenShift, selectShiftTotals } from '@/app/lib/shifts'
import { StockError } from '@/app/lib/stock'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

// Saved with two decimals, however it was typed
const amountSchema = (emptyMessage: string) => z.string().trim().min(1, emptyMessage).regex(/^\d{1,12}(\.\d{1,2})?$/, 'Must be a number like 500 or 500.50').transform((amount) => formatCents(toCents(amount)!))

const goneMessage = 'This shift no longer exists'
const outdatedMessage = 'Could not save. Reload the page and try again.'
const closedMessage = 'This shift is closed, so nothing can be added to it.'

export type ShiftValues = { shiftKey: string, locationId: string, startingAmount: string }

export type ShiftFormState = {
    // Only in the Point of Sale, because the page goes to the shift
    success?: boolean
    message?: string
    errors?: { [Key in keyof ShiftValues]?: string }
    inputs: ShiftValues
} | null

const shiftSchema = z.object({
    shiftKey: z.uuid(),
    locationId: locationIdSchema,
    startingAmount: amountSchema('Fill in how much cash is in the drawer, or 0')
})

// In the Point of Sale it stays there, with the cart
export async function openShift(isInPos: boolean, prevState: ShiftFormState, formData: FormData): Promise<ShiftFormState> {
    const { userId } = await verifyPageAccess(shiftRoute, 'canCreate')

    const inputs: ShiftValues = {
        shiftKey: String(formData.get('shiftKey') ?? ''),
        locationId: String(formData.get('locationId') ?? ''),
        startingAmount: String(formData.get('startingAmount') ?? '')
    }
    const parsedData = shiftSchema.safeParse(inputs)
    if(!parsedData.success){
        const errors: { [Key in keyof ShiftValues]?: string } = {}
        for(const { path: [field], message } of parsedData.error.issues) errors[field as keyof ShiftValues] ??= message
        return { message: errors.shiftKey ? 'Could not save' : undefined, errors, inputs }
    }

    const { shiftKey, locationId, startingAmount } = parsedData.data
    const { currency } = await getCompany()
    let result: { id: number } | { problem: string }
    try {
        result = await db.transaction(async (tx): Promise<typeof result> => {
            // One at a time for each cashier, so the second one finds what the first one saved
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`open-shift-${userId}`}, 0))`)
            // The same form can arrive twice, when the answer to the first one got lost
            const [earlier] = await tx.select({ id: shiftTable.id, startingAmount: shiftTable.startingAmount, locationId: shiftTable.locationId, createdById: shiftTable.createdById }).from(shiftTable).where(eq(shiftTable.shiftKey, shiftKey)).limit(1)
            if(earlier && earlier.createdById !== userId) return { problem: outdatedMessage }
            // Changed after sending it, so don't pretend that this was saved
            if(earlier && (earlier.startingAmount !== startingAmount || (locationId !== null && earlier.locationId !== locationId))) return { problem: `Shift #${earlier.id} was opened already, with ${formatAmount(earlier.startingAmount, currency)}.` }
            if(earlier) return earlier
            const open = await selectOpenShift(tx, userId)
            if(open) return { problem: `Your shift #${open.id} is still open. Close that one first.` }

            const location = await findLocation(tx, locationId)
            const [shift] = await tx.insert(shiftTable).values({ shiftKey, locationId: location.id, startingAmount, createdById: userId }).returning({ id: shiftTable.id })
            return shift
        })
    } catch (error) {
        // About the location
        if(!(error instanceof StockError)) throw error
        result = { problem: error.message }
    }

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if('problem' in result) return { message: result.problem, inputs }
    await setToast(`Shift #${result.id} opened`)
    if(isInPos) return { success: true, inputs }
    redirect(`${shiftRoute}/${result.id}`)
}

export type CashValues = { movementKey: string, direction: 'in' | 'out', amount: string, reason: string }

export type CashFormState = {
    success?: boolean
    message?: string
    errors?: { [Key in keyof CashValues]?: string }
    inputs: CashValues
} | null

const cashSchema = z.object({
    movementKey: z.uuid(),
    direction: z.enum(['in', 'out']),
    amount: amountSchema('Amount is required').refine((amount) => Number(amount) > 0, 'Amount must be more than 0'),
    reason: z.string().trim().min(1, 'Reason is required').max(255, 'Reason is too long')
})

// Cash that goes in or out for something other than a sale or a refund
export async function saveCashMovement(shiftId: number, prevState: CashFormState, formData: FormData): Promise<CashFormState> {
    const { userId, access } = await verifyPageAccess(shiftRoute, 'canCreate')

    const inputs: CashValues = {
        movementKey: String(formData.get('movementKey') ?? ''),
        direction: formData.get('direction') === 'in' ? 'in' : 'out',
        amount: String(formData.get('amount') ?? ''),
        reason: String(formData.get('reason') ?? '')
    }
    const parsedId = idSchema.safeParse(shiftId)
    const parsedData = cashSchema.safeParse({ ...inputs, direction: formData.get('direction') })
    if(!parsedId.success) return { message: 'Could not save', inputs }
    if(!parsedData.success){
        const errors: { [Key in keyof CashValues]?: string } = {}
        for(const { path: [field], message } of parsedData.error.issues) errors[field as keyof CashValues] ??= message
        return { message: errors.movementKey || errors.direction ? 'Could not save' : undefined, errors, inputs }
    }

    const { movementKey, direction, amount, reason } = parsedData.data
    const signedAmount = direction === 'in' ? amount : `-${amount}`
    const { currency } = await getCompany()
    const problem = await db.transaction(async (tx) => {
        // Locked, so it can't be closed until this is saved. Not for reading only, so the same form arriving twice waits here too.
        const [shift] = await tx.select({ id: shiftTable.id, closedAt: shiftTable.closedAt }).from(shiftTable).where(visibleShift(parsedId.data, userId, access)).for('update')
        if(!shift) return goneMessage
        const [earlier] = await tx.select({ shiftId: cashMovementTable.shiftId, amount: cashMovementTable.amount, reason: cashMovementTable.reason, createdById: cashMovementTable.createdById }).from(cashMovementTable).where(eq(cashMovementTable.movementKey, movementKey)).limit(1)
        if(earlier && (earlier.shiftId !== shift.id || earlier.createdById !== userId)) return outdatedMessage
        // Changed after sending it, so don't pretend that this was saved
        if(earlier && (earlier.amount !== signedAmount || earlier.reason !== reason)) return `This was saved already, as ${formatAmount(earlier.amount, currency)} for "${earlier.reason}". Check the shift before you add more.`
        if(earlier) return null
        if(shift.closedAt) return closedMessage
        await tx.insert(cashMovementTable).values({ movementKey, shiftId: shift.id, amount: signedAmount, reason, createdById: userId })
        return null
    })

    revalidatePath('/', 'layout')
    if(problem) return { message: problem, inputs }
    await setToast(`${formatAmount(amount, currency)} ${direction === 'in' ? 'put in' : 'taken out'}`)
    return { success: true, inputs }
}

export type CloseShiftState = {
    message?: string
    error?: string
    // The amount that has to be confirmed first
    confirming?: string
    counted: string
} | null

const countedSchema = amountSchema('Count the cash in the drawer and fill in the total, or 0')

// Asks for the amount to be confirmed first, because a closed shift can't be opened again.
// Only after that it says what was expected, so the count doesn't go by that.
export async function closeShift(shiftId: number, prevState: CloseShiftState, formData: FormData): Promise<CloseShiftState> {
    const { userId, access } = await verifyPageAccess(shiftRoute, 'canCreate')

    const input = String(formData.get('counted') ?? '')
    const parsedId = idSchema.safeParse(shiftId)
    if(!parsedId.success) return { message: 'Could not save', counted: input }
    const parsedCounted = countedSchema.safeParse(input)
    if(!parsedCounted.success) return { error: parsedCounted.error.issues[0].message, counted: input }
    const counted = parsedCounted.data
    if(formData.get('confirmed') !== counted) return { confirming: counted, counted: input }

    const problem = await db.transaction(async (tx) => {
        // Waits for a sale or refund that is being saved, and keeps new ones out
        const [shift] = await tx.select({ id: shiftTable.id, closedAt: shiftTable.closedAt, closedById: shiftTable.closedById, countedAmount: shiftTable.countedAmount }).from(shiftTable)
            .where(visibleShift(parsedId.data, userId, access)).for('update')
        if(!shift) return goneMessage
        // The same form can arrive twice, when the answer to the first one got lost
        if(shift.closedAt) return shift.closedById === userId && shift.countedAmount === counted ? null : 'This shift was closed already.'
        const { expected } = await selectShiftTotals(tx, shift.id)
        await tx.update(shiftTable).set({ closedAt: new Date(), closedById: userId, countedAmount: counted, expectedAmount: expected }).where(eq(shiftTable.id, shift.id))
        return null
    })

    revalidatePath('/', 'layout')
    if(problem) return { message: problem, counted: input }
    await setToast(`Shift #${parsedId.data} closed`)
    redirect(`${shiftRoute}/${parsedId.data}`)
}

export type ShiftNoteState = { message?: string, note: string } | null

// The only thing that can still change after closing, to explain a difference
export async function saveShiftNote(shiftId: number, prevState: ShiftNoteState, formData: FormData): Promise<ShiftNoteState> {
    const { userId, access } = await verifyPageAccess(shiftRoute, 'canCreate')

    const input = String(formData.get('note') ?? '')
    const parsedId = idSchema.safeParse(shiftId)
    const note = input.trim()
    if(!parsedId.success) return { message: 'Could not save', note: input }
    if(note.length > 255) return { message: 'Note is too long', note: input }

    const problem = await db.transaction(async (tx) => {
        const [shift] = await tx.select({ id: shiftTable.id, closedAt: shiftTable.closedAt }).from(shiftTable).where(visibleShift(parsedId.data, userId, access)).for('update')
        if(!shift) return goneMessage
        if(!shift.closedAt) return 'Close the shift first'
        await tx.update(shiftTable).set({ note }).where(eq(shiftTable.id, shift.id))
        return null
    })

    revalidatePath('/', 'layout')
    if(problem) return { message: problem, note: input }
    await setToast('Note saved')
    return { note }
}
