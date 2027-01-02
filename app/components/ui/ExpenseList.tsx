'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { groupThousands } from '@/app/lib/amounts'
import { billPaymentMethods } from '@/app/lib/bill-options'
import { categoriesRoute, expenseRoute } from '@/app/lib/expense-options'
import type { ExpenseListData } from '@/app/lib/list-data'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type Expense = ExpenseListData['expenses'][number]

const getSearchColumns = (showAmount: (amount: string) => string): SearchColumn<Expense>[] => [
    { key: 'expense', label: 'Expense', getText: (expense) => `#${expense.id}` },
    { key: 'date', label: 'Date', getText: (expense) => expense.date },
    { key: 'category', label: 'Category', getText: (expense) => expense.category },
    { key: 'paidTo', label: 'Paid to', getText: (expense) => expense.paidTo },
    { key: 'amount', label: 'Amount', getText: (expense) => [showAmount(expense.amount), groupThousands(expense.amount), expense.amount] },
    { key: 'method', label: 'Method', getText: (expense) => billPaymentMethods[expense.method].label },
    { key: 'createdBy', label: 'Added by', getText: (expense) => expense.createdBy ?? '' }
]

// A category can have any name, so a prefix keeps them apart from the choice for all of them
const allValue = 'all'
const categoryPrefix = 'is:'

export default function ExpenseList({ userId, expenses, hasOlder, categories, canManage }: ExpenseListData){
    const showAmount = useAmounts()
    const filterItems = [{ value: allValue, label: 'All' }, ...categories.map((name) => ({ value: categoryPrefix + name, label: name }))]
    const [filter, setFilter] = useSavedFilter(userId, 'expense-category', filterItems.map((item) => item.value), allValue)
    const filteredExpenses = filter === allValue ? expenses : expenses.filter((expense) => categoryPrefix + expense.category === filter)
    const { results, search } = useTableSearch(filteredExpenses, getSearchColumns(showAmount))
    // The search and the filter only see the loaded expenses, so an older one can still match
    const scope = hasOlder ? `None of the newest ${expenses.length} expenses` : 'No expenses'

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search expenses'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='expense-category-filter'>Category</Label>
                    <Select items={filterItems} value={filter} onValueChange={setFilter}>
                        <SelectTrigger id='expense-category-filter' className='w-48'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </div>
                {canManage && <Button variant='outline' nativeButton={false} render={<Link href={categoriesRoute}/>} className='sm:ml-auto'>Categories</Button>}
            </div>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Expense</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Paid to</TableHead>
                            <TableHead className='text-right'>Amount</TableHead>
                            <TableHead>Method</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((expense, index) => (
                            <TableRow key={expense.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`${expenseRoute}/${expense.id}`} className='hover:underline'>#{expense.id}</Link></TableCell>
                                <TableCell className='tabular-nums'>{expense.date}</TableCell>
                                <TableCell className='max-w-48 truncate'>{expense.category}</TableCell>
                                <TableCell className='max-w-64 truncate'>{expense.paidTo}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(expense.amount)}</TableCell>
                                <TableCell>{billPaymentMethods[expense.method].label}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{expense.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={8}>{expenses.length === 0 ? 'No expenses yet.' : filteredExpenses.length === 0 ? `${scope} ${hasOlder ? 'have' : 'with'} this category.` : `${scope} match your search.`}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {expenses.length} expenses.</p>}
        </div>
    )
}
