'use client'
import Link from 'next/link'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import QuotationStatusBadge from './QuotationStatusBadge'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { groupThousands } from '@/app/lib/amounts'
import type { QuotationListData } from '@/app/lib/list-data'
import { quotationRoute, quotationStatus, quotationStatuses, quotationStatusNames, type QuotationStatus } from '@/app/lib/quotation-options'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'
import { useToday } from '@/hooks/use-today'

type Quotation = QuotationListData['quotations'][number]

type Filter = QuotationStatus | 'all'

const getSearchColumns = (showAmount: (amount: string) => string, today: string | null): SearchColumn<Quotation>[] => [
    { key: 'quotation', label: 'Quotation', getText: (quotation) => `#${quotation.id}` },
    { key: 'customer', label: 'Customer', getText: (quotation) => quotation.customer },
    { key: 'date', label: 'Quotation date', getText: (quotation) => quotation.date },
    { key: 'validUntil', label: 'Valid until', getText: (quotation) => quotation.validUntil },
    { key: 'total', label: 'Total', getText: ({ total }) => [showAmount(total), groupThousands(total), total] },
    { key: 'status', label: 'Status', getText: (quotation) => quotationStatuses[quotationStatus(quotation, today)].label },
    { key: 'createdBy', label: 'Added by', getText: (quotation) => quotation.createdBy ?? '' }
]

const filterItems: { value: Filter, label: string }[] = [
    { value: 'all', label: 'All' },
    ...quotationStatusNames.map((name) => ({ value: name, label: quotationStatuses[name].label }))
]

export default function QuotationList({ userId, quotations, hasMore }: QuotationListData){
    const showAmount = useAmounts()
    const today = useToday()
    const [filter, setFilter] = useSavedFilter(userId, 'quotation-status', filterItems.map((item) => item.value), 'all')
    const filtered = filter === 'all' ? quotations : quotations.filter((quotation) => quotationStatus(quotation, today) === filter)
    const { results, search } = useTableSearch(filtered, getSearchColumns(showAmount, today))
    // The search and the filter only see the loaded quotations, so an older invoiced one can still match
    const scope = hasMore ? `None of these ${quotations.length} quotations` : 'No quotations'

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search quotations'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='quotation-status-filter'>Status</Label>
                    <Select items={filterItems} value={filter} onValueChange={setFilter}>
                        <SelectTrigger id='quotation-status-filter' className='w-40'>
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
                            <TableHead>Quotation</TableHead>
                            <TableHead>Customer</TableHead>
                            <TableHead>Quotation date</TableHead>
                            <TableHead>Valid until</TableHead>
                            <TableHead className='text-right'>Total</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((quotation, index) => (
                            <TableRow key={quotation.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`${quotationRoute}/${quotation.id}`} className='hover:underline'>#{quotation.id}</Link></TableCell>
                                <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{quotation.customer}</TableCell>
                                <TableCell className='tabular-nums'>{quotation.date}</TableCell>
                                <TableCell className='tabular-nums'>{quotation.validUntil}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(quotation.total)}</TableCell>
                                <TableCell><QuotationStatusBadge quotation={quotation}/></TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{quotation.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={8}>{quotations.length === 0 ? 'No quotations yet.' : filtered.length === 0 ? `${scope} ${hasMore ? 'have' : 'with'} this status.` : `${scope} match your search.`}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasMore && <p className='text-sm text-muted-foreground'>These are all quotations without an invoice, and after that the newest invoiced ones.</p>}
        </div>
    )
}
