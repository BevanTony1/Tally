'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { formatPesos } from '@/app/lib/amounts'
import type { SaleListData } from '@/app/lib/list-data'
import { paymentMethods } from '@/app/lib/sale-options'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<SaleListData['sales'][number]>[] = [
    { key: 'sale', label: 'Sale', getText: (sale) => `#${sale.id}` },
    { key: 'date', label: 'Date', getText: (sale) => sale.date },
    { key: 'customer', label: 'Customer', getText: (sale) => sale.customer ?? '' },
    { key: 'location', label: 'Location', getText: (sale) => sale.location },
    { key: 'items', label: 'Items', getText: (sale) => sale.items },
    { key: 'payment', label: 'Payment', getText: (sale) => paymentMethods[sale.paymentMethod].label },
    { key: 'total', label: 'Total', getText: (sale) => [formatPesos(sale.total), sale.total] },
    { key: 'createdBy', label: 'Cashier', getText: (sale) => sale.createdBy ?? '' }
]

const columnsWithoutLocation = searchColumns.filter((column) => column.key !== 'location')

export default function SaleList({ sales, hasOlder, showLocation }: SaleListData){
    const { results, search } = useTableSearch(sales, showLocation ? searchColumns : columnsWithoutLocation)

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
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((sale, index) => (
                            <TableRow key={sale.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`/sale/${sale.id}`} className='hover:underline'>#{sale.id}</Link></TableCell>
                                <TableCell className='tabular-nums'>{sale.date}</TableCell>
                                <TableCell className='max-w-48 truncate'>{sale.customer}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{sale.location}</TableCell>}
                                <TableCell className='max-w-64 truncate'>{sale.items}</TableCell>
                                <TableCell>{paymentMethods[sale.paymentMethod].label}</TableCell>
                                <TableCell className='text-right tabular-nums'>{formatPesos(sale.total)}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{sale.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 9 : 8}>{sales.length === 0 ? 'Nothing sold yet.' : hasOlder ? `None of the newest ${sales.length} sales match your search.` : 'No sales match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {sales.length} sales.</p>}
        </div>
    )
}
