import { Suspense } from 'react'
import TodoForm from '@/app/components/ui/TodoForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getTodos } from '@/app/lib/dal'

async function NewTodoContent(){
    const [latest] = await getTodos()
    // The key starts a fresh form once a todo was created
    return <TodoForm key={latest?.id}/>
}

export default function NewTodo(){
    return(
        <Suspense fallback={<FormSkeleton fields={2}/>}>
            <NewTodoContent/>
        </Suspense>
    )
}
