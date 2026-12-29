'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { RiArrowDownLine, RiArrowUpLine, RiPencilLine } from '@remixicon/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { setTodoDone, updateTodoOrder } from '@/app/actions/todos'
import type { TodoListData } from '@/app/lib/list-data'
import { priorities, todoOrderNames, todoOrders, type Priority, type TodoOrder } from '@/app/lib/todo-options'
import { listKeys, refreshList } from '@/hooks/use-list'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'
import { useToday } from '@/hooks/use-today'

type Todo = { id: number, subject: string, description: string, done: boolean, dueDate: string | null, priority: Priority }

const statusLabel = (done: boolean) => done ? 'Done' : 'To do'

const searchColumns: SearchColumn<Todo>[] = [
    { key: 'subject', label: 'Subject', getText: (todo) => todo.subject },
    { key: 'description', label: 'Description', getText: (todo) => todo.description },
    { key: 'due', label: 'Due', getText: (todo) => todo.dueDate ?? '' },
    { key: 'priority', label: 'Priority', getText: (todo) => priorities[todo.priority].label },
    { key: 'status', label: 'Status', getText: (todo) => statusLabel(todo.done) }
]

// Dates like 2026-12-28 compare as text. Today is null until it is known.
const isOverdue = (todo: Todo, today: string | null) => !todo.done && todo.dueDate !== null && today !== null && todo.dueDate < today

const statusFilters = {
    all: { label: 'All', emptyMessage: 'No todos yet.', test: () => true },
    open: { label: 'To do', emptyMessage: 'Nothing left to do.', test: (todo: Todo) => !todo.done },
    overdue: { label: 'Overdue', emptyMessage: 'Nothing is overdue.', test: isOverdue },
    done: { label: 'Done', emptyMessage: 'No todos are done.', test: (todo: Todo) => todo.done }
}

type StatusFilter = keyof typeof statusFilters

const filterItems = (Object.keys(statusFilters) as StatusFilter[]).map((name) => ({ value: name, label: statusFilters[name].label }))
const orderItems = todoOrderNames.map((name) => ({ value: name, label: todoOrders[name].label }))

// What each column sorts by. Todos without a value go last either way.
const sortValues = {
    subject: (todo: Todo) => todo.subject,
    description: (todo: Todo) => todo.description || null,
    due: (todo: Todo) => todo.dueDate,
    priority: (todo: Todo) => priorities[todo.priority].rank,
    status: (todo: Todo) => Number(todo.done)
}

type SortColumn = keyof typeof sortValues
type Sort = { column: SortColumn, isDescending: boolean } | null

function sortTodos(todos: Todo[], sort: Sort){
    if(!sort) return todos
    const getValue = sortValues[sort.column]
    return todos.toSorted((first, second) => {
        const a = getValue(first)
        const b = getValue(second)
        if(a === null || b === null) return Number(a === null) - Number(b === null)
        const result = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))
        return sort.isDescending ? -result : result
    })
}

type SortHeadProps = {
    column: SortColumn
    label: string
    sort: Sort
    onSort: (sort: Sort) => void
    className?: string
}

// Each click goes one step further: ascending, descending, and back to the saved order
function SortHead({ column, label, sort, onSort, className }: SortHeadProps){
    const current = sort?.column === column ? sort : null
    const handleClick = () => onSort(!current ? { column, isDescending: false } : current.isDescending ? null : { column, isDescending: true })

    return(
        <TableHead className={className} aria-sort={!current ? 'none' : current.isDescending ? 'descending' : 'ascending'}>
            <Button size='sm' variant='ghost' className='-ml-3' onClick={handleClick}>
                {label}
                {current && (current.isDescending ? <RiArrowDownLine/> : <RiArrowUpLine/>)}
            </Button>
        </TableHead>
    )
}

function TodoRow({ todo, index, today }: { todo: Todo, index: number, today: string | null }){
    const [done, setDone] = useOptimistic(todo.done)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (checked: boolean) => {
        startTransition(async () => {
            setDone(checked)
            try {
                await setTodoDone(todo.id, checked)
                await refreshList<TodoListData>(listKeys.todos, (data) => ({ ...data, todos: data.todos.map((item) => item.id === todo.id ? { ...item, done: checked } : item) }))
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
            <TableIndexCell index={index}/>
            <TableCell>
                <Checkbox checked={done} onCheckedChange={handleChange} disabled={isPending} aria-label={`${todo.subject} is done`}/>
            </TableCell>
            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                <Link href={`/todo/${todo.id}`} className='hover:underline'>{todo.subject}</Link>
            </TableCell>
            <TableCell className='max-w-64 truncate text-muted-foreground'>{todo.description}</TableCell>
            <TableCell>
                <div className='flex items-center gap-2'>
                    {todo.dueDate}
                    {isOverdue({ ...todo, done }, today) && <Badge variant='destructive'>Overdue</Badge>}
                </div>
            </TableCell>
            <TableCell>{priorities[todo.priority].label}</TableCell>
            <TableCell>
                <Badge variant={done ? 'default' : 'outline'}>{statusLabel(done)}</Badge>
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

// The todos come in the saved order
export default function TodoList({ todos, order: savedOrder }: { todos: Todo[], order: TodoOrder }){
    const today = useToday()
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
    const [sort, setSort] = useState<Sort>(null)
    const [order, setOrder] = useOptimistic(savedOrder)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const filter = statusFilters[statusFilter]
    const filteredTodos = todos.filter((todo) => filter.test(todo, today))
    const { results, search } = useTableSearch(filteredTodos, searchColumns)
    const visibleTodos = sortTodos(results, sort)

    const handleOrderChange = (newOrder: TodoOrder | null) => {
        if(!newOrder) return
        // Otherwise the sorted column would hide the new order
        setSort(null)
        startTransition(async () => {
            setOrder(newOrder)
            try {
                await updateTodoOrder(newOrder)
                await refreshList<TodoListData>(listKeys.todos, (data) => ({ ...data, order: newOrder }))
                setError(null)
            } catch (error) {
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
                setError('Could not save the order. Try again.')
            }
        })
    }

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search todos'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='status-filter'>Status</Label>
                    <Select items={filterItems} value={statusFilter} onValueChange={(value) => setStatusFilter(value ?? 'all')}>
                        <SelectTrigger id='status-filter' className='w-32'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='todo-order'>Show first</Label>
                    <Select items={orderItems} value={order} onValueChange={handleOrderChange} disabled={isPending}>
                        <SelectTrigger id='todo-order' className='w-46'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            {orderItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            {error && <p className='text-red-500 text-sm'>{error}</p>}
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead className='w-10'><span className='sr-only'>Done</span></TableHead>
                            <SortHead column='subject' label='Subject' sort={sort} onSort={setSort}/>
                            <SortHead column='description' label='Description' sort={sort} onSort={setSort}/>
                            <SortHead column='due' label='Due' sort={sort} onSort={setSort} className='w-44'/>
                            <SortHead column='priority' label='Priority' sort={sort} onSort={setSort} className='w-24'/>
                            <SortHead column='status' label='Status' sort={sort} onSort={setSort} className='w-24'/>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibleTodos.map((todo, index) => <TodoRow key={todo.id} todo={todo} index={index} today={today}/>)}
                        {visibleTodos.length === 0 && <TableEmptyRow colSpan={8}>{todos.length === 0 ? 'No todos yet.' : filteredTodos.length === 0 ? filter.emptyMessage : 'No todos match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
