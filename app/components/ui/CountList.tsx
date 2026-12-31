'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import CountStatusBadge, { countStatus } from './CountStatusBadge'
import LocalTime from './LocalTime'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { countRoute, scopeLabel } from '@/app/lib/count-options'
import { formatDateTime } from '@/app/lib/date-time'
import type { CountListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type StockCount = CountListData['counts'][number]

const progressText = (count: StockCount) => `${count.counted} of ${count.items}`

const searchColumns: SearchColumn<StockCount>[] = [
    { key: 'count', label: 'Count', getText: (count) => `#${count.id}` },
    { key: 'location', label: 'Location', getText: (count) => count.location },
    { key: 'items', label: 'Items', getText: (count) => scopeLabel(count.category) },
    { key: 'started', label: 'Started', getText: (count) => formatDateTime(count.startedAt) },
    { key: 'createdBy', label: 'Started by', getText: (count) => count.createdBy ?? '' },
    { key: 'counted', label: 'Counted', getText: progressText },
    { key: 'differences', label: 'Differences', getText: (count) => String(count.differences) },
    { key: 'status', label: 'Status', getText: (count) => countStatus(count.isFinished) }
]

const columnsWithoutLocation = searchColumns.filter((column) => column.key !== 'location')

export default function CountList({ counts, hasOlder, showLocation }: CountListData){
    const { results, search } = useTableSearch(counts, showLocation ? searchColumns : columnsWithoutLocation)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search stock counts'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Count</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Items</TableHead>
                            <TableHead>Started</TableHead>
                            <TableHead>Started by</TableHead>
                            <TableHead className='text-right'>Counted</TableHead>
                            <TableHead className='text-right'>Differences</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((count, index) => (
                            <TableRow key={count.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`${countRoute}/${count.id}`} className='hover:underline'>#{count.id}</Link></TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{count.location}</TableCell>}
                                <TableCell className='max-w-48 truncate'>{scopeLabel(count.category)}</TableCell>
                                <TableCell><LocalTime value={count.startedAt}/></TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{count.createdBy}</TableCell>
                                <TableCell className='text-right tabular-nums'>{progressText(count)}</TableCell>
                                <TableCell className='text-right tabular-nums'>{count.differences}</TableCell>
                                <TableCell><CountStatusBadge isFinished={count.isFinished}/></TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 9 : 8}>{counts.length === 0 ? 'No stock counts yet.' : hasOlder ? `None of the newest ${counts.length} stock counts match your search.` : 'No stock counts match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {counts.length} stock counts.</p>}
        </div>
    )
}
