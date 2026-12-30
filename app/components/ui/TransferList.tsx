'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { TransferListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<TransferListData['transfers'][number]>[] = [
    { key: 'transfer', label: 'Transfer', getText: (transfer) => `#${transfer.id}` },
    { key: 'date', label: 'Date', getText: (transfer) => transfer.date },
    { key: 'from', label: 'From', getText: (transfer) => transfer.from },
    { key: 'to', label: 'To', getText: (transfer) => transfer.to },
    { key: 'items', label: 'Items', getText: (transfer) => transfer.items },
    { key: 'note', label: 'Note', getText: (transfer) => transfer.note },
    { key: 'createdBy', label: 'Moved by', getText: (transfer) => transfer.createdBy ?? '' }
]

export default function TransferList({ transfers, hasOlder }: TransferListData){
    const { results, search } = useTableSearch(transfers, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search transfers'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Transfer</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>From</TableHead>
                            <TableHead>To</TableHead>
                            <TableHead>Items</TableHead>
                            <TableHead>Note</TableHead>
                            <TableHead>Moved by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((transfer, index) => (
                            <TableRow key={transfer.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`/transfer/${transfer.id}`} className='hover:underline'>#{transfer.id}</Link></TableCell>
                                <TableCell className='tabular-nums'>{transfer.date}</TableCell>
                                <TableCell className='min-w-32 whitespace-normal wrap-anywhere'>{transfer.from}</TableCell>
                                <TableCell className='min-w-32 whitespace-normal wrap-anywhere'>{transfer.to}</TableCell>
                                <TableCell className='max-w-64 truncate'>{transfer.items}</TableCell>
                                <TableCell className='max-w-48 truncate'>{transfer.note}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{transfer.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={8}>{transfers.length === 0 ? 'Nothing moved yet.' : hasOlder ? `None of the newest ${transfers.length} transfers match your search.` : 'No transfers match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {transfers.length} transfers.</p>}
        </div>
    )
}
