import { Suspense } from 'react'
import TodoForm from '@/app/components/ui/TodoForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveTodo } from '@/app/actions/todos'
import { getLatestTodoId, verifyPageAccess } from '@/app/lib/dal'

async function NewTodoContent(){
    await verifyPageAccess('/todo')
    // The key starts a fresh form once a todo was created
    return <TodoForm key={await getLatestTodoId()} action={saveTodo.bind(null, null)}/>
}

export default function NewTodo(){
    return(
        <Suspense fallback={<FormSkeleton fields={2}/>}>
            <NewTodoContent/>
        </Suspense>
    )
}
