'use server'

import * as z from 'zod'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { expenseCategoryTable, expenseTable } from '@/db/schema'
import { positiveAmountSchema } from '@/app/lib/amount-schema'
import { verifyPageAccess, visibleExpense, type Transaction } from '@/app/lib/dal'
import { isUniqueViolation } from '@/app/lib/db-errors'
import { canDeleteCategories, canRenameCategories, cleanCategoryName, expenseRoute, maxCategoryName } from '@/app/lib/expense-options'
import { lockPaymentMethods } from '@/app/lib/payment-methods'
import { methodGoneMessage } from '@/app/lib/payment-options'
import { pastDateSchema } from '@/app/lib/stock-schemas'
import { setToast } from '@/app/lib/toast'

const idSchema = z.int().positive().max(2147483647)

const goneMessage = 'This expense no longer exists'
const outdatedMessage = 'Could not save. Reload the page and try again.'

// The category is its name, because a new one has no id yet
export type ExpenseValues = { amount: string, date: string, category: string, method: string, paidTo: string, note: string }

export type ExpenseFormState = {
    success?: boolean
    message?: string
    errors?: { [Key in keyof ExpenseValues]?: string }
    inputs: ExpenseValues
    // The category the form started with. Without JavaScript the page reloads after an error, and would forget it.
    startCategory?: string
} | null

const categoryNameSchema = z.string().transform(cleanCategoryName).pipe(z.string().min(1, 'Choose a category').max(maxCategoryName, 'Category is too long'))

const expenseSchema = z.object({
    amount: positiveAmountSchema,
    date: pastDateSchema,
    category: categoryNameSchema,
    method: z.string().min(1, 'Choose how it was paid').max(50, 'Choose how it was paid'),
    paidTo: z.string().trim().max(255, 'Paid to is too long'),
    note: z.string().trim().max(5000, 'Note is too long')
})

function readExpense(formData: FormData){
    const inputs: ExpenseValues = {
        amount: String(formData.get('amount') ?? ''),
        date: String(formData.get('date') ?? ''),
        category: String(formData.get('category') ?? ''),
        method: String(formData.get('method') ?? ''),
        paidTo: String(formData.get('paidTo') ?? ''),
        // Forms send line breaks as \r\n
        note: String(formData.get('note') ?? '').replaceAll('\r\n', '\n')
    }
    const parsed = expenseSchema.safeParse(inputs)
    if(parsed.success) return { inputs, values: parsed.data }
    // Only the first problem of each input
    const errors: { [Key in keyof ExpenseValues]?: string } = {}
    for(const { path: [field], message } of parsed.error.issues) errors[field as keyof ExpenseValues] ??= message
    return { inputs, errors }
}

// Finds the category with this name, or adds it. Locked, so it can't be deleted until the expense is saved.
async function findOrAddCategory(tx: Transaction, name: string){
    // It can be deleted between adding and finding it, so this tries again
    for(let attempt = 0; attempt < 3; attempt++){
        const [found] = await tx.select({ id: expenseCategoryTable.id }).from(expenseCategoryTable).where(sql`lower(${expenseCategoryTable.name}) = lower(${name})`).for('key share')
        if(found) return found.id
        // Nothing when someone else adds the same one at this moment. Then the next attempt finds it.
        const [added] = await tx.insert(expenseCategoryTable).values({ name }).onConflictDoNothing().returning({ id: expenseCategoryTable.id })
        if(added) return added.id
    }
    throw new Error('Could not find or add the category')
}

export async function createExpense(prevState: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
    const { userId } = await verifyPageAccess(expenseRoute, 'canCreate')

    const { inputs, values, errors } = readExpense(formData)
    const parsedKey = z.uuid().safeParse(formData.get('expenseKey'))
    if(!parsedKey.success) return { message: 'Could not save', errors, inputs }
    if(!values) return { errors, inputs }

    const { category, ...data } = values
    const result = await db.transaction(async (tx): Promise<{ id: number, isChanged: boolean } | 'outdated' | 'method'> => {
        // The same form can arrive twice at once, so the second one waits for the first
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`expense-${parsedKey.data}`}, 0))`)
        const [earlier] = await tx.select({ expense: expenseTable, category: expenseCategoryTable.name }).from(expenseTable)
            .innerJoin(expenseCategoryTable, eq(expenseTable.categoryId, expenseCategoryTable.id)).where(eq(expenseTable.expenseKey, parsedKey.data)).limit(1)
        if(earlier){
            if(earlier.expense.createdById !== userId) return 'outdated'
            const isSame = (Object.keys(data) as (keyof typeof data)[]).every((key) => earlier.expense[key] === data[key]) && earlier.category.toLowerCase() === category.toLowerCase()
            return { id: earlier.expense.id, isChanged: !isSame }
        }
        // First, so it doesn't add a category when this can't be saved
        if(!await lockPaymentMethods(tx, 'forPurchases', [data.method])) return 'method'
        const categoryId = await findOrAddCategory(tx, category)
        const [expense] = await tx.insert(expenseTable).values({ ...data, categoryId, expenseKey: parsedKey.data, createdById: userId }).returning({ id: expenseTable.id })
        return { id: expense.id, isChanged: false }
    })

    // Also after a problem, because what is on the screen can be out of date
    revalidatePath('/', 'layout')
    if(result === 'outdated') return { message: outdatedMessage, inputs }
    if(result === 'method') return { errors: { method: methodGoneMessage }, inputs }
    // Changed after sending it, so don't pretend that this was saved
    await setToast(result.isChanged ? 'This expense was added already, without your last changes' : 'Expense added')
    redirect(`${expenseRoute}/${result.id}`)
}

export async function saveExpense(expenseId: number, prevState: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
    const { userId, access } = await verifyPageAccess(expenseRoute, 'canEdit')

    const { inputs, values, errors } = readExpense(formData)
    const parsedId = idSchema.safeParse(expenseId)
    const startCategory = String(formData.get('startCategory') ?? '')
    if(!parsedId.success) return { message: 'Could not save', inputs }
    if(!values) return { errors, inputs, startCategory }

    const { category, ...data } = values
    const problem = await db.transaction(async (tx): Promise<'gone' | 'method' | null> => {
        // First, so an expense that is gone doesn't add a category
        const [expense] = await tx.select({ id: expenseTable.id, method: expenseTable.method }).from(expenseTable).where(visibleExpense(parsedId.data, userId, access)).for('update')
        if(!expense) return 'gone'
        if(!await lockPaymentMethods(tx, 'forPurchases', [data.method], [expense.method])) return 'method'
        // Left alone when it wasn't changed here. It can be renamed since the form was opened, and looking up the old name would add that again.
        const categoryId = category === startCategory ? undefined : await findOrAddCategory(tx, category)
        await tx.update(expenseTable).set({ ...data, categoryId }).where(eq(expenseTable.id, expense.id))
        return null
    })

    revalidatePath('/', 'layout')
    if(problem === 'gone') return { message: goneMessage, inputs }
    if(problem === 'method') return { errors: { method: methodGoneMessage }, inputs, startCategory }
    await setToast('Expense saved')
    return { success: true, inputs }
}

export async function deleteExpense(expenseId: number): Promise<void> {
    const { userId, access } = await verifyPageAccess(expenseRoute, 'canDelete')

    const deleted = await db.delete(expenseTable).where(visibleExpense(idSchema.parse(expenseId), userId, access)).returning({ id: expenseTable.id })
    revalidatePath('/', 'layout')
    if(deleted.length > 0) await setToast('Expense deleted')
    redirect(expenseRoute)
}

// Every expense with this category gets the new name too. Gives what is wrong, or null.
export async function renameCategory(categoryId: number, newName: string): Promise<string | null> {
    const { access } = await verifyPageAccess(expenseRoute, 'canEdit')
    if(!canRenameCategories(access)) redirect(expenseRoute)

    const id = idSchema.parse(categoryId)
    const name = categoryNameSchema.safeParse(newName)
    if(!name.success) return cleanCategoryName(String(newName)) === '' ? 'Name is required' : 'Name is too long'
    let problem: string | null = null
    try {
        const saved = await db.update(expenseCategoryTable).set({ name: name.data }).where(eq(expenseCategoryTable.id, id)).returning({ id: expenseCategoryTable.id })
        if(saved.length === 0) problem = 'This category no longer exists'
    } catch (error) {
        if(!isUniqueViolation(error)) throw error
        problem = 'There is already a category with this name'
    }

    revalidatePath('/', 'layout')
    if(!problem) await setToast('Category renamed')
    return problem
}

export async function deleteCategory(categoryId: number): Promise<void> {
    const { access } = await verifyPageAccess(expenseRoute, 'canDelete')
    if(!canDeleteCategories(access)) redirect(expenseRoute)

    const id = idSchema.parse(categoryId)
    const message = await db.transaction(async (tx) => {
        // Waits for an expense that is being saved with it, and keeps new ones out
        const [category] = await tx.select({ id: expenseCategoryTable.id }).from(expenseCategoryTable).where(eq(expenseCategoryTable.id, id)).for('update')
        if(!category) return 'This category was deleted already'
        if(await tx.$count(expenseTable, eq(expenseTable.categoryId, id)) > 0) return 'This category has expenses, so it can\'t be deleted'
        await tx.delete(expenseCategoryTable).where(eq(expenseCategoryTable.id, id))
        return 'Category deleted'
    })
    revalidatePath('/', 'layout')
    await setToast(message)
}
