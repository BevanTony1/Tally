'use client'
import Link from 'next/link'
import { RiPrinterLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import { groupThousands } from '@/app/lib/amounts'
import ReturnStateBadge from './ReturnStateBadge'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { SaleListData } from '@/app/lib/list-data'
import { returnStates } from '@/app/lib/return-options'
import { useReceiptPrinter } from '@/hooks/use-receipt-printer'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

// An invoice has its own payments
const getPaymentText = (sale: SaleListData['sales'][number]) => sale.invoiceId === null ? sale.payment ?? '' : `Invoice #${sale.invoiceId}`

const getSearchColumns = (showAmount: (amount: string) => string): SearchColumn<SaleListData['sales'][number]>[] => [
    { key: 'sale', label: 'Sale', getText: (sale) => `#${sale.id}` },
    { key: 'date', label: 'Date', getText: (sale) => sale.date },
    { key: 'customer', label: 'Customer', getText: (sale) => sale.customer ?? '' },
    { key: 'location', label: 'Location', getText: (sale) => sale.location },
    { key: 'items', label: 'Items', getText: (sale) => sale.items },
    { key: 'payment', label: 'Payment', getText: getPaymentText },
    { key: 'total', label: 'Total', getText: (sale) => [showAmount(sale.total), groupThousands(sale.total), sale.total] },
    { key: 'returned', label: 'Returned', getText: (sale) => returnStates[sale.returnState]?.label ?? '' },
    { key: 'createdBy', label: 'Cashier', getText: (sale) => sale.createdBy ?? '' }
]

export default function SaleList({ sales, hasOlder, showLocation }: SaleListData){
    const showAmount = useAmounts()
    const { print, isLoading, paper } = useReceiptPrinter()
    const { results, search } = useTableSearch(sales, getSearchColumns(showAmount).filter((column) => showLocation || column.key !== 'location'))

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search sales'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Sale</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Customer</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Items</TableHead>
                            <TableHead>Payment</TableHead>
                            <TableHead className='text-right'>Total</TableHead>
                            <TableHead>Cashier</TableHead>
                            <TableHead><span className='sr-only'>Receipt</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((sale, index) => (
                            <TableRow key={sale.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'>
                                    <div className='flex items-center gap-2'><Link href={`/sale/${sale.id}`} className='hover:underline'>#{sale.id}</Link><ReturnStateBadge state={sale.returnState}/></div>
                                </TableCell>
                                <TableCell className='tabular-nums'>{sale.date}</TableCell>
                                <TableCell className='max-w-48 truncate'>{sale.customer}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{sale.location}</TableCell>}
                                <TableCell className='max-w-64 truncate'>{sale.items}</TableCell>
                                <TableCell className='max-w-48 truncate'>{getPaymentText(sale)}</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(sale.total)}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{sale.createdBy}</TableCell>
                                <TableCell className='py-0 text-right'>
                                    {/* An invoice is printed on its own page */}
                                    {sale.invoiceId === null && <Button type='button' size='icon-sm' variant='ghost' disabled={isLoading} focusableWhenDisabled onClick={() => print('sale', sale.id)} aria-label={`Print receipt of sale #${sale.id}`} title='Print receipt'><RiPrinterLine/></Button>}
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 10 : 9}>{sales.length === 0 ? 'Nothing sold yet.' : hasOlder ? `None of the newest ${sales.length} sales match your search.` : 'No sales match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {paper}
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {sales.length} sales.</p>}
        </div>
    )
}
