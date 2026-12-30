'use client'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import ListError from './ListError'
import { ReportTableSkeleton } from './Skeletons'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import type { ReportListData } from '@/app/lib/list-data'
import { isNumberColumn, reports, type ReportColumn, type ReportName } from '@/app/lib/report-options'
import { listKeys, useList } from '@/hooks/use-list'
import { cn } from '@/lib/utils'

export default function ReportTable({ report, query }: { report: ReportName, query: string }){
    const showAmount = useAmounts()
    const showCell = (cell: string | null, { type }: Pick<ReportColumn, 'type'>) => cell === null ? '-' : type === 'amount' ? showAmount(cell) : cell
    const { data, hasError, isLoading, reload } = useList<ReportListData>(listKeys.report(query), { keepPreviousData: true })
    // Another report has other columns, so that one doesn't stay
    const isOld = data !== undefined && data.query !== query
    if(hasError && (!data || isOld)) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data || (isOld && new URLSearchParams(data.query).get('report') !== report)) return <ReportTableSkeleton/>

    const { columns, rows, rowCount, totals } = data
    return(
        <div aria-busy={isOld} className={cn('flex flex-col gap-4 transition-opacity', isOld && 'opacity-50')}>
            <dl className='flex flex-wrap gap-x-8 gap-y-3'>
                {totals.map((total) => (
                    <div key={total.label} className='grid gap-1'>
                        <dt className='text-sm text-muted-foreground'>{total.label}</dt>
                        <dd className='text-xl font-medium tabular-nums'>{showCell(total.value, total)}</dd>
                    </div>
                ))}
            </dl>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            {columns.map((column) => <TableHead key={column.label} className={cn(isNumberColumn(column) && 'text-right')}>{column.label}</TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((row, index) => (
                            // The rows have no id, and are never changed one by one
                            <TableRow key={index}>
                                <TableIndexCell index={index}/>
                                {row.map((cell, cellIndex) => (
                                    <TableCell key={cellIndex} className={isNumberColumn(columns[cellIndex]) ? 'text-right tabular-nums' : 'max-w-64 truncate'}>{showCell(cell, columns[cellIndex])}</TableCell>
                                ))}
                            </TableRow>
                        ))}
                        {rows.length === 0 && <TableEmptyRow colSpan={columns.length + 1}>{reports[report].emptyMessage}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {rowCount > rows.length && <p className='text-sm text-muted-foreground'>These are the first {rows.length} of {rowCount} rows. The totals and the export have all of them.</p>}
        </div>
    )
}
