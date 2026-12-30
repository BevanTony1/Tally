'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { ReceiptListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<ReceiptListData['receipts'][number]>[] = [
    { key: 'receipt', label: 'Receipt', getText: (receipt) => `#${receipt.id}` },
    { key: 'date', label: 'Date', getText: (receipt) => receipt.date },
    { key: 'order', label: 'Purchase order', getText: (receipt) => `#${receipt.orderId}` },
    { key: 'supplier', label: 'Supplier', getText: (receipt) => receipt.supplier },
    { key: 'location', label: 'Location', getText: (receipt) => receipt.location },
    { key: 'items', label: 'Items', getText: (receipt) => receipt.items },
    { key: 'note', label: 'Delivery note', getText: (receipt) => receipt.note },
    { key: 'createdBy', label: 'Received by', getText: (receipt) => receipt.createdBy ?? '' }
]

const columnsWithoutLocation = searchColumns.filter((column) => column.key !== 'location')

export default function ReceiptList({ receipts, hasOlder, showLocation }: ReceiptListData){
    const { results, search } = useTableSearch(receipts, showLocation ? searchColumns : columnsWithoutLocation)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search receipts'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Receipt</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Purchase order</TableHead>
                            <TableHead>Supplier</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Items</TableHead>
                            <TableHead>Delivery note</TableHead>
                            <TableHead>Received by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((receipt, index) => (
                            <TableRow key={receipt.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`/receiving/${receipt.id}`} className='hover:underline'>#{receipt.id}</Link></TableCell>
                                <TableCell className='tabular-nums'>{receipt.date}</TableCell>
                                <TableCell>#{receipt.orderId}</TableCell>
                                <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{receipt.supplier}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{receipt.location}</TableCell>}
                                <TableCell className='max-w-64 truncate'>{receipt.items}</TableCell>
                                <TableCell className='max-w-48 truncate'>{receipt.note}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{receipt.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 9 : 8}>{receipts.length === 0 ? 'Nothing received yet.' : hasOlder ? `None of the newest ${receipts.length} receipts match your search.` : 'No receipts match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {receipts.length} receipts.</p>}
        </div>
    )
}
