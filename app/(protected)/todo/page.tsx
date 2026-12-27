import { Suspense } from 'react'
import TodoList from '@/app/components/ui/TodoList'
import { TodoListSkeleton } from '@/app/components/ui/Skeletons'
import { getTodos } from '@/app/lib/dal'

async function TodoListContent(){
    return <TodoList todos={await getTodos()}/>
}

export default function Todo(){
    return(
        <Suspense fallback={<TodoListSkeleton/>}>
            <TodoListContent/>
        </Suspense>
    )
}
