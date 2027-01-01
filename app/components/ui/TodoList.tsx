'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { RiArrowDownLine, RiArrowUpLine, RiPencilLine } from '@remixicon/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { updateTodoOrder, updateTodoStatus } from '@/app/actions/todos'
import type { TodoListData } from '@/app/lib/list-data'
import { priorities, todoOrderNames, todoOrders, todoStatuses, todoStatusNames, type Priority, type TodoOrder, type TodoStatus } from '@/app/lib/todo-options'
import { listKeys, refreshList } from '@/hooks/use-list'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'
import { useToday } from '@/hooks/use-today'

type Todo = { id: number, subject: string, description: string, status: TodoStatus, dueDate: string | null, priority: Priority }

const searchColumns: SearchColumn<Todo>[] = [
    { key: 'subject', label: 'Subject', getText: (todo) => todo.subject },
    { key: 'description', label: 'Description', getText: (todo) => todo.description },
    { key: 'due', label: 'Due', getText: (todo) => todo.dueDate ?? '' },
    { key: 'priority', label: 'Priority', getText: (todo) => priorities[todo.priority].label },
    { key: 'status', label: 'Status', getText: (todo) => todoStatuses[todo.status].label }
]

// Dates like 2026-12-28 compare as text. Today is null until it is known.
const isOverdue = (todo: Todo, today: string | null) => !todoStatuses[todo.status].isClosed && todo.dueDate !== null && today !== null && todo.dueDate < today

type StatusFilter = 'all' | 'overdue' | TodoStatus

const statusItems = todoStatusNames.map((name) => ({ value: name, label: todoStatuses[name].label }))
const filterItems: { value: StatusFilter, label: string }[] = [{ value: 'all', label: 'All' }, { value: 'overdue', label: 'Overdue' }, ...statusItems]

const matchesFilter = (todo: Todo, filter: StatusFilter, today: string | null) =>
    filter === 'all' || (filter === 'overdue' ? isOverdue(todo, today) : todo.status === filter)

const orderItems = todoOrderNames.map((name) => ({ value: name, label: todoOrders[name].label }))

// What each column sorts by. Todos without a value go last either way.
const sortValues = {
    subject: (todo: Todo) => todo.subject,
    description: (todo: Todo) => todo.description || null,
    due: (todo: Todo) => todo.dueDate,
    priority: (todo: Todo) => priorities[todo.priority].rank,
    status: (todo: Todo) => todoStatusNames.indexOf(todo.status)
}

type SortColumn = keyof typeof sortValues
type Sort = { column: SortColumn, isDescending: boolean } | null

// How a sort is saved: the column, with a minus in front when it is descending
const noSort = 'none'
const sortNames = [noSort, ...Object.keys(sortValues).flatMap((column) => [column, `-${column}`])]
const toSortName = (sort: Sort) => sort ? `${sort.isDescending ? '-' : ''}${sort.column}` : noSort
const toSort = (name: string): Sort => name === noSort ? null : { column: name.replace('-', '') as SortColumn, isDescending: name.startsWith('-') }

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
    const [status, setStatus] = useOptimistic(todo.status)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (newStatus: TodoStatus | null) => {
        if(!newStatus) return
        startTransition(async () => {
            setStatus(newStatus)
            try {
                await updateTodoStatus(todo.id, newStatus)
                await refreshList<TodoListData>(listKeys.todos, (data) => ({ ...data, todos: data.todos.map((item) => item.id === todo.id ? { ...item, status: newStatus } : item) }))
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
            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                <Link href={`/todo/${todo.id}`} className='hover:underline'>{todo.subject}</Link>
            </TableCell>
            <TableCell className='max-w-64 truncate text-muted-foreground'>{todo.description}</TableCell>
            <TableCell>{todo.dueDate}</TableCell>
            <TableCell>{priorities[todo.priority].label}</TableCell>
            <TableCell>
                <div className='flex items-center gap-2'>
                    <Select items={statusItems} value={status} onValueChange={handleChange} disabled={isPending}>
                        <SelectTrigger size='sm' className='w-34' aria-label={`Status of ${todo.subject}`}>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {statusItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    {isOverdue({ ...todo, status }, today) && <Badge variant='destructive'>Overdue</Badge>}
                </div>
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
export default function TodoList({ userId, todos, order: savedOrder }: { userId: number, todos: Todo[], order: TodoOrder }){
    const today = useToday()
    const [statusFilter, setStatusFilter] = useSavedFilter(userId, 'todo-status', filterItems.map((item) => item.value), 'all')
    const [sortName, setSortName] = useSavedFilter(userId, 'todo-sort', sortNames, noSort)
    const sort = toSort(sortName)
    const setSort = (sort: Sort) => setSortName(toSortName(sort))
    const [order, setOrder] = useOptimistic(savedOrder)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const filteredTodos = todos.filter((todo) => matchesFilter(todo, statusFilter, today))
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
                    <Select items={filterItems} value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger id='status-filter' className='w-36'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectGroup>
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
                            <SelectGroup>
                                {orderItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectGroup>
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
                            <SortHead column='subject' label='Subject' sort={sort} onSort={setSort}/>
                            <SortHead column='description' label='Description' sort={sort} onSort={setSort}/>
                            <SortHead column='due' label='Due' sort={sort} onSort={setSort} className='w-28'/>
                            <SortHead column='priority' label='Priority' sort={sort} onSort={setSort} className='w-24'/>
                            <SortHead column='status' label='Status' sort={sort} onSort={setSort} className='w-60'/>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibleTodos.map((todo, index) => <TodoRow key={todo.id} todo={todo} index={index} today={today}/>)}
                        {visibleTodos.length === 0 && <TableEmptyRow colSpan={7}>{todos.length === 0 ? 'No todos yet.' : filteredTodos.length === 0 ? 'No todos with this status.' : 'No todos match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
