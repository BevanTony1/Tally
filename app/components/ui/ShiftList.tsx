'use client'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DifferenceBadge from './DifferenceBadge'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { groupThousands } from '@/app/lib/amounts'
import { formatDateTime } from '@/app/lib/date-time'
import type { ShiftListData } from '@/app/lib/list-data'
import { describeDifference } from '@/app/lib/shift-options'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const getSearchColumns = (showAmount: (amount: string) => string): SearchColumn<ShiftListData['shifts'][number]>[] => {
    const getAmount = (amount: string | null) => amount === null ? '' : [showAmount(amount), groupThousands(amount), amount]
    return [
        { key: 'shift', label: 'Shift', getText: (shift) => `#${shift.id}` },
        { key: 'cashier', label: 'Cashier', getText: (shift) => shift.cashier ?? '' },
        { key: 'location', label: 'Location', getText: (shift) => shift.location },
        { key: 'opened', label: 'Opened', getText: (shift) => formatDateTime(shift.openedAt) },
        { key: 'closed', label: 'Closed', getText: (shift) => shift.closedAt === null ? 'Open' : formatDateTime(shift.closedAt) },
        { key: 'expected', label: 'Expected', getText: (shift) => getAmount(shift.expected) },
        { key: 'counted', label: 'Counted', getText: (shift) => getAmount(shift.counted) },
        { key: 'difference', label: 'Difference', getText: (shift) => shift.difference === null ? '' : describeDifference(shift.difference, showAmount).text }
    ]
}

export default function ShiftList({ shifts, hasOlder, showLocation }: ShiftListData){
    const showAmount = useAmounts()
    const { results, search } = useTableSearch(shifts, getSearchColumns(showAmount).filter((column) => showLocation || column.key !== 'location'))

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search shifts'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Shift</TableHead>
                            <TableHead>Cashier</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Opened</TableHead>
                            <TableHead>Closed</TableHead>
                            <TableHead className='text-right'>Expected</TableHead>
                            <TableHead className='text-right'>Counted</TableHead>
                            <TableHead>Difference</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((shift, index) => (
                            <TableRow key={shift.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`/shift/${shift.id}`} className='hover:underline'>#{shift.id}</Link></TableCell>
                                <TableCell className='max-w-48 truncate'>{shift.cashier}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{shift.location}</TableCell>}
                                <TableCell className='tabular-nums'>{formatDateTime(shift.openedAt)}</TableCell>
                                <TableCell className='tabular-nums'>{shift.closedAt === null ? <Badge>Open</Badge> : formatDateTime(shift.closedAt)}</TableCell>
                                <TableCell className='text-right tabular-nums'>{shift.expected !== null && showAmount(shift.expected)}</TableCell>
                                <TableCell className='text-right tabular-nums'>{shift.counted !== null && showAmount(shift.counted)}</TableCell>
                                <TableCell>{shift.difference !== null && <DifferenceBadge difference={shift.difference}/>}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 9 : 8}>{shifts.length === 0 ? 'No shifts yet.' : hasOlder ? `None of the newest ${shifts.length} shifts match your search.` : 'No shifts match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {shifts.length} shifts.</p>}
        </div>
    )
}
