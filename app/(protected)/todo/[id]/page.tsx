import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import TodoForm from '@/app/components/ui/TodoForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveTodo } from '@/app/actions/todos'
import { getTodo, verifyPageAccess } from '@/app/lib/dal'

async function EditTodoContent({ params }: { params: Promise<{ id: string }> }){
    await verifyPageAccess('/todo')
    const { id } = await params
    const todo = /^[1-9]\d{0,8}$/.test(id) ? await getTodo(Number(id)) : undefined
    if(!todo) notFound()
    // The key starts a fresh form once something was saved
    return <TodoForm key={`${todo.id}-${todo.updatedAt.getTime()}`} action={saveTodo.bind(null, todo.id)} todo={{ id: todo.id, subject: todo.subject, description: todo.description, dueDate: todo.dueDate, priority: todo.priority, status: todo.status }}/>
}

export default function EditTodo({ params }: PageProps<'/todo/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5} isUpdate/>}>
            <EditTodoContent params={params}/>
        </Suspense>
    )
}
