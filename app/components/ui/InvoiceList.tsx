'use client'
import Link from 'next/link'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import InvoiceStatusBadge from './InvoiceStatusBadge'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { groupThousands } from '@/app/lib/amounts'
import { billLeft, isOverdue } from '@/app/lib/bill-options'
import { invoiceRoute, invoiceStatus, invoiceStatuses, invoiceStatusNames, toBillAmounts, type InvoiceStatus } from '@/app/lib/invoice-options'
import type { InvoiceListData } from '@/app/lib/list-data'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'
import { useToday } from '@/hooks/use-today'

type Invoice = InvoiceListData['invoices'][number]

type Filter = InvoiceStatus | 'all' | 'overdue'

const getLeft = (invoice: Invoice) => billLeft(toBillAmounts(invoice))
const isLate = (invoice: Invoice, today: string | null) => isOverdue({ ...toBillAmounts(invoice), dueDate: invoice.dueDate }, today)

const getSearchColumns = (showAmount: (amount: string) => string, today: string | null): SearchColumn<Invoice>[] => {
    const getAmountText = (amount: string) => [showAmount(amount), groupThousands(amount), amount]
    return [
        { key: 'invoice', label: 'Invoice', getText: (invoice) => `#${invoice.id}` },
        { key: 'customer', label: 'Customer', getText: (invoice) => invoice.customer ?? '' },
        { key: 'location', label: 'Location', getText: (invoice) => invoice.location },
        { key: 'date', label: 'Invoice date', getText: (invoice) => invoice.date },
        { key: 'dueDate', label: 'Due date', getText: (invoice) => invoice.dueDate },
        { key: 'total', label: 'Total', getText: (invoice) => getAmountText(invoice.total) },
        { key: 'left', label: 'Left to pay', getText: (invoice) => getAmountText(getLeft(invoice)) },
        { key: 'status', label: 'Status', getText: (invoice) => [invoiceStatuses[invoiceStatus(invoice)].label, ...(isLate(invoice, today) ? ['Overdue'] : [])] },
        { key: 'createdBy', label: 'Added by', getText: (invoice) => invoice.createdBy ?? '' }
    ]
}

const filterItems: { value: Filter, label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'overdue', label: 'Overdue' },
    ...invoiceStatusNames.map((name) => ({ value: name, label: invoiceStatuses[name].label }))
]

export default function InvoiceList({ userId, invoices, hasMore, showLocation }: InvoiceListData){
    const showAmount = useAmounts()
    const today = useToday()
    const [filter, setFilter] = useSavedFilter(userId, 'invoice-status', filterItems.map((item) => item.value), 'all')
    const filtered = filter === 'all' ? invoices : invoices.filter((invoice) => filter === 'overdue' ? isLate(invoice, today) : invoiceStatus(invoice) === filter)
    const { results, search } = useTableSearch(filtered, getSearchColumns(showAmount, today).filter((column) => showLocation || column.key !== 'location'))
    // The search and the filter only see the loaded invoices, so an older paid one can still match
    const scope = hasMore ? `None of these ${invoices.length} invoices` : 'No invoices'

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search invoices'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='invoice-status-filter'>Status</Label>
                    <Select items={filterItems} value={filter} onValueChange={setFilter}>
                        <SelectTrigger id='invoice-status-filter' className='w-40'>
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
                            <TableHead>Invoice</TableHead>
                            <TableHead>Customer</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Invoice date</TableHead>
                            <TableHead>Due date</TableHead>
                            <TableHead className='text-right'>Total</TableHead>
                            <TableHead className='text-right'>Left to pay</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((invoice, index) => (
                            <TableRow key={invoice.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`${invoiceRoute}/${invoice.id}`} className='hover:underline'>#{invoice.id}</Link></TableCell>
                                <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{invoice.customer}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{invoice.location}</TableCell>}
                                <TableCell className='tabular-nums'>{invoice.date}</TableCell>
                                {/* The badge says it too, so it isn't only the color */}
                                <TableCell className={isLate(invoice, today) ? 'text-destructive tabular-nums' : 'tabular-nums'}>{invoice.dueDate}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(invoice.total)}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(getLeft(invoice))}</TableCell>
                                <TableCell><InvoiceStatusBadge invoice={invoice}/></TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{invoice.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 10 : 9}>{invoices.length === 0 ? 'No invoices yet.' : filtered.length === 0 ? (filter === 'overdue' ? `${scope} are overdue.` : `${scope} ${hasMore ? 'have' : 'with'} this status.`) : `${scope} match your search.`}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasMore && <p className='text-sm text-muted-foreground'>These are all invoices that still have to be paid, by due date, and after that the newest other ones.</p>}
        </div>
    )
}
