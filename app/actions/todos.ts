'use server'

import * as z from 'zod'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/index'
import { todoTable, userTable } from '@/db/schema'
import { verifyPageAccess } from '@/app/lib/dal'
import { setToast } from '@/app/lib/toast'
import { defaultPriority, priorityNames, todoOrderNames, type Priority, type TodoOrder } from '@/app/lib/todo-options'

const idSchema = z.int().positive().max(2147483647)

const todoSchema = z.object({
    subject: z.string().trim().min(1, 'Subject is required').max(255, 'Subject is too long'),
    description: z.string().trim().max(5000, 'Description is too long'),
    // Postgres has no year 0
    dueDate: z.string().refine((date) => date === '' || (z.iso.date().safeParse(date).success && !date.startsWith('0000')), 'Due date must be a date').transform((date) => date || null),
    priority: z.enum(priorityNames, 'Choose a priority'),
    // A checkbox is only sent when it is checked
    done: z.literal('on').optional().transform((done) => done === 'on')
})

export type TodoFormState = {
    message?: string
    errors?: { subject?: string[], description?: string[], dueDate?: string[], priority?: string[], done?: string[] }
    inputs: { subject: string, description: string, dueDate: string, priority: Priority, done: boolean }
} | null

// Creates a todo when todoId is null
export async function saveTodo(todoId: number | null, prevState: TodoFormState, formData: FormData): Promise<TodoFormState> {
    const { userId } = await verifyPageAccess('/todo')

    const inputs = {
        subject: String(formData.get('subject') ?? ''),
        // Forms send line breaks as \r\n
        description: String(formData.get('description') ?? '').replaceAll('\r\n', '\n'),
        dueDate: String(formData.get('dueDate') ?? ''),
        priority: priorityNames.find((name) => name === formData.get('priority')) ?? defaultPriority,
        done: formData.get('done') === 'on'
    }
    const parsedId = idSchema.nullable().safeParse(todoId)
    if(!parsedId.success){
        return { message: 'Could not save', inputs }
    }
    const parsedData = todoSchema.safeParse({ ...inputs, priority: formData.get('priority') ?? undefined, done: formData.get('done') ?? undefined })
    if(!parsedData.success){
        return { errors: z.flattenError(parsedData.error).fieldErrors, inputs }
    }

    if(parsedId.data === null){
        await db.insert(todoTable).values({ ...parsedData.data, userId })
    } else {
        // Users can only change their own todos
        const updated = await db.update(todoTable).set(parsedData.data)
            .where(and(eq(todoTable.id, parsedId.data), eq(todoTable.userId, userId))).returning({ id: todoTable.id })
        if(updated.length === 0){
            return { message: 'This todo no longer exists', inputs }
        }
    }

    revalidatePath('/', 'layout')
    await setToast(parsedId.data === null ? 'Todo created' : 'Todo saved')
    redirect('/todo')
}

export async function setTodoDone(todoId: number, done: boolean): Promise<void> {
    const { userId } = await verifyPageAccess('/todo')

    await db.update(todoTable).set({ done: z.boolean().parse(done) }).where(and(eq(todoTable.id, idSchema.parse(todoId)), eq(todoTable.userId, userId)))
    revalidatePath('/', 'layout')
}

// Also applies to the todos on the dashboard
export async function updateTodoOrder(order: TodoOrder): Promise<void> {
    const { userId } = await verifyPageAccess('/todo')

    await db.update(userTable).set({ todoOrder: z.enum(todoOrderNames).parse(order) }).where(eq(userTable.id, userId))
    revalidatePath('/', 'layout')
    await setToast('Order saved')
}

export async function deleteTodo(todoId: number): Promise<void> {
    const { userId } = await verifyPageAccess('/todo')

    await db.delete(todoTable).where(and(eq(todoTable.id, idSchema.parse(todoId)), eq(todoTable.userId, userId)))
    revalidatePath('/', 'layout')
    await setToast('Todo deleted')
    redirect('/todo')
}
