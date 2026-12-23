'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableEmptyRow from './TableEmptyRow'
import TableSearch from './TableSearch'
import { setTodoDone } from '@/app/actions/todos'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type Todo = { id: number, subject: string, description: string, done: boolean }

const statusLabel = (done: boolean) => done ? 'Done' : 'To do'

const searchColumns: SearchColumn<Todo>[] = [
    { key: 'subject', label: 'Subject', getText: (todo) => todo.subject },
    { key: 'description', label: 'Description', getText: (todo) => todo.description },
    { key: 'status', label: 'Status', getText: (todo) => statusLabel(todo.done) }
]

function TodoRow({ todo }: { todo: Todo }){
    const [done, setDone] = useOptimistic(todo.done)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (checked: boolean) => {
        startTransition(async () => {
            setDone(checked)
            try {
                await setTodoDone(todo.id, checked)
                setError(null)
            } catch (error) {
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
                setError('Could not save. Try again.')
            }
        })
    }

    return(
        <TableRow>
            <TableCell>
                <Checkbox checked={done} onCheckedChange={handleChange} disabled={isPending} aria-label={`${todo.subject} is done`}/>
            </TableCell>
            <TableCell className='font-medium whitespace-normal wrap-anywhere'>
                <Link href={`/todo/${todo.id}`} className='hover:underline'>{todo.subject}</Link>
            </TableCell>
            <TableCell className='max-w-64 truncate text-muted-foreground'>{todo.description}</TableCell>
            <TableCell className='text-muted-foreground'>
                {statusLabel(done)}
                {error && <p className='text-red-500 text-sm'>{error}</p>}
            </TableCell>
            <TableCell>
                <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`/todo/${todo.id}`}/>} aria-label={`Edit ${todo.subject}`}>
                    <RiPencilLine/>
                </Button>
            </TableCell>
        </TableRow>
    )
}

export default function TodoList({ todos }: { todos: Todo[] }){
    const { results, search } = useTableSearch(todos, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search todos'/>
            <div className='rounded-lg border'>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className='w-10'><span className='sr-only'>Done</span></TableHead>
                            <TableHead>Subject</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead className='w-32'>Status</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((todo) => <TodoRow key={todo.id} todo={todo}/>)}
                        {results.length === 0 && <TableEmptyRow colSpan={5}>{todos.length === 0 ? 'No todos yet.' : 'No todos match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}
