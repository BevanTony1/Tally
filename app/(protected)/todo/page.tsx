import { Suspense } from 'react'
import TodoList from '@/app/components/ui/TodoList'
import { TodoListSkeleton } from '@/app/components/ui/Skeletons'
import { getTodoOrder, getTodos } from '@/app/lib/dal'

async function TodoListContent(){
    const [todos, order] = await Promise.all([getTodos(), getTodoOrder()])
    return <TodoList todos={todos} order={order}/>
}

export default function Todo(){
    return(
        <Suspense fallback={<TodoListSkeleton/>}>
            <TodoListContent/>
        </Suspense>
    )
}
