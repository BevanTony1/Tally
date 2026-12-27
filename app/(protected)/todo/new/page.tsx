import { Suspense } from 'react'
import TodoForm from '@/app/components/ui/TodoForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getLatestTodoId } from '@/app/lib/dal'

async function NewTodoContent(){
    // The key starts a fresh form once a todo was created
    return <TodoForm key={await getLatestTodoId()}/>
}

export default function NewTodo(){
    return(
        <Suspense fallback={<FormSkeleton fields={2}/>}>
            <NewTodoContent/>
        </Suspense>
    )
}
