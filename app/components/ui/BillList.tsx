'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import BillStatusBadge from './BillStatusBadge'
import { useAmounts } from './CurrencyProvider'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { groupThousands } from '@/app/lib/amounts'
import { billLeft, billRoute, billStatus, billStatuses, billStatusNames, isOverdue, type BillStatus } from '@/app/lib/bill-options'
import type { BillListData } from '@/app/lib/list-data'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'
import { useToday } from '@/hooks/use-today'

type Bill = BillListData['bills'][number]

type Filter = BillStatus | 'all' | 'overdue'

const getSearchColumns = (showAmount: (amount: string) => string, today: string | null): SearchColumn<Bill>[] => {
    const getAmountText = (amount: string) => [showAmount(amount), groupThousands(amount), amount]
    return [
        { key: 'bill', label: 'Bill', getText: (bill) => `#${bill.id}` },
        { key: 'supplier', label: 'Supplier', getText: (bill) => bill.supplier },
        { key: 'number', label: 'Bill number', getText: (bill) => bill.number },
        { key: 'billDate', label: 'Bill date', getText: (bill) => bill.billDate },
        { key: 'dueDate', label: 'Due date', getText: (bill) => bill.dueDate },
        { key: 'amount', label: 'Amount', getText: (bill) => getAmountText(bill.amount) },
        { key: 'left', label: 'Left to pay', getText: (bill) => getAmountText(billLeft(bill)) },
        { key: 'status', label: 'Status', getText: (bill) => [billStatuses[billStatus(bill)].label, ...(isOverdue(bill, today) ? ['Overdue'] : [])] },
        { key: 'createdBy', label: 'Added by', getText: (bill) => bill.createdBy ?? '' }
    ]
}

const filterItems: { value: Filter, label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'overdue', label: 'Overdue' },
    ...billStatusNames.map((name) => ({ value: name, label: billStatuses[name].label }))
]

export default function BillList({ userId, bills, hasMore, unbilledCount, canCreate }: BillListData){
    const showAmount = useAmounts()
    const today = useToday()
    const [filter, setFilter] = useSavedFilter(userId, 'bill-status', filterItems.map((item) => item.value), 'all')
    const filteredBills = filter === 'all' ? bills : bills.filter((bill) => filter === 'overdue' ? isOverdue(bill, today) : billStatus(bill) === filter)
    const { results, search } = useTableSearch(filteredBills, getSearchColumns(showAmount, today))
    // The search and the filter only see the loaded bills, so an older paid one can still match
    const scope = hasMore ? `None of these ${bills.length} bills` : 'No bills'

    return(
        <div className='flex flex-col gap-3'>
            {unbilledCount > 0 && (
                <div className='flex flex-wrap items-center gap-x-3 gap-y-2 text-sm'>
                    <p>{unbilledCount === 1 ? '1 delivery has no bill yet.' : `${unbilledCount} deliveries have no bill yet.`}</p>
                    {canCreate && <Button size='sm' variant='outline' nativeButton={false} render={<Link href={`${billRoute}/new`}/>}>Add bill</Button>}
                </div>
            )}
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search bills'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='bill-status-filter'>Status</Label>
                    <Select items={filterItems} value={filter} onValueChange={setFilter}>
                        <SelectTrigger id='bill-status-filter' className='w-40'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Bill</TableHead>
                            <TableHead>Supplier</TableHead>
                            <TableHead>Bill number</TableHead>
                            <TableHead>Bill date</TableHead>
                            <TableHead>Due date</TableHead>
                            <TableHead className='text-right'>Amount</TableHead>
                            <TableHead className='text-right'>Left to pay</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((bill, index) => (
                            <TableRow key={bill.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`${billRoute}/${bill.id}`} className='hover:underline'>#{bill.id}</Link></TableCell>
                                <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{bill.supplier}</TableCell>
                                <TableCell className='max-w-48 truncate'>{bill.number}</TableCell>
                                <TableCell className='tabular-nums'>{bill.billDate}</TableCell>
                                {/* The badge says it too, so it isn't only the color */}
                                <TableCell className={isOverdue(bill, today) ? 'text-destructive tabular-nums' : 'tabular-nums'}>{bill.dueDate}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(bill.amount)}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(billLeft(bill))}</TableCell>
                                <TableCell><BillStatusBadge bill={bill}/></TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{bill.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={10}>{bills.length === 0 ? 'No bills yet.' : filteredBills.length === 0 ? (filter === 'overdue' ? `${scope} are overdue.` : `${scope} ${hasMore ? 'have' : 'with'} this status.`) : `${scope} match your search.`}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasMore && <p className='text-sm text-muted-foreground'>These are all bills to pay, by due date, and after that the newest paid ones.</p>}
        </div>
    )
}
