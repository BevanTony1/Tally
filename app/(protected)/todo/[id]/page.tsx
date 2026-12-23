import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import TodoForm from '@/app/components/ui/TodoForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getTodos } from '@/app/lib/dal'

async function EditTodoContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const todo = (await getTodos()).find((todo) => String(todo.id) === id)
    if(!todo) notFound()
    // The key starts a fresh form once something was saved
    return <TodoForm key={`${todo.id}-${todo.updatedAt.getTime()}`} todo={{ id: todo.id, subject: todo.subject, description: todo.description, done: todo.done }}/>
}

export default function EditTodo({ params }: PageProps<'/todo/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={3} isUpdate/>}>
            <EditTodoContent params={params}/>
        </Suspense>
    )
}
