'use client'
import ListError from './ListError'
import { TodoListSkeleton } from './Skeletons'
import TodoList from './TodoList'
import type { TodoListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function TodoScreen(){
    const { data, hasFailed, isLoading, reload } = useList<TodoListData>(listKeys.todos)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <TodoListSkeleton/>
    return <TodoList userId={data.userId} todos={data.todos} order={data.order}/>
}
