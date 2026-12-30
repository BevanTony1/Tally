'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { groupThousands } from '@/app/lib/amounts'
import type { ReturnListData } from '@/app/lib/list-data'
import { paymentMethods } from '@/app/lib/sale-options'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const getSearchColumns = (showAmount: (amount: string) => string): SearchColumn<ReturnListData['returns'][number]>[] => [
    { key: 'return', label: 'Return', getText: (row) => `#${row.id}` },
    { key: 'date', label: 'Date', getText: (row) => row.date },
    { key: 'sale', label: 'Sale', getText: (row) => `#${row.saleId}` },
    { key: 'customer', label: 'Customer', getText: (row) => row.customer ?? '' },
    { key: 'location', label: 'Location', getText: (row) => row.location },
    { key: 'items', label: 'Items', getText: (row) => row.items },
    { key: 'method', label: 'Refunded by', getText: (row) => paymentMethods[row.refundMethod].label },
    { key: 'total', label: 'Refund', getText: (row) => [showAmount(row.total), groupThousands(row.total), row.total] },
    { key: 'createdBy', label: 'Added by', getText: (row) => row.createdBy ?? '' }
]

export default function ReturnList({ returns, hasOlder, showLocation }: ReturnListData){
    const showAmount = useAmounts()
    const { results, search } = useTableSearch(returns, getSearchColumns(showAmount).filter((column) => showLocation || column.key !== 'location'))

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search returns'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Return</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Sale</TableHead>
                            <TableHead>Customer</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Items</TableHead>
                            <TableHead>Refunded by</TableHead>
                            <TableHead className='text-right'>Refund</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((row, index) => (
                            <TableRow key={row.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`/return/${row.id}`} className='hover:underline'>#{row.id}</Link></TableCell>
                                <TableCell className='tabular-nums'>{row.date}</TableCell>
                                <TableCell>#{row.saleId}</TableCell>
                                <TableCell className='max-w-48 truncate'>{row.customer}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{row.location}</TableCell>}
                                <TableCell className='max-w-64 truncate'>{row.items}</TableCell>
                                <TableCell>{paymentMethods[row.refundMethod].label}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(row.total)}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{row.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 10 : 9}>{returns.length === 0 ? 'Nothing came back yet.' : hasOlder ? `None of the newest ${returns.length} returns match your search.` : 'No returns match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {returns.length} returns.</p>}
        </div>
    )
}
