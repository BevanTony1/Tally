'use client'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ShowMoreButton from './ShowMoreButton'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { countStep } from '@/app/lib/count-options'
import { findUnit, importColumnNames, importColumns, importStatuses, parseYesNo, type ImportColumn, type ImportData, type ImportResult, type ImportStatus } from '@/app/lib/import-options'
import { defaultUnit, units } from '@/app/lib/item-options'
import { cn } from '@/lib/utils'

type Filter = ImportStatus | 'all'

// Mistakes first, because nothing can be imported before those are fixed
const statusOrder: ImportStatus[] = ['mistake', 'new', 'existing']

const numberColumns: ImportColumn[] = ['price', 'cost', 'minimumStock', 'openingStock']

// How a cell is understood, or the text itself when it isn't
function getCellText(name: ImportColumn, cell: string){
    if(name === 'sku') return cell.toUpperCase()
    if(name === 'unit'){
        const unit = cell ? findUnit(cell) : defaultUnit
        return unit ? units[unit].label : cell
    }
    if(name === 'hasStock'){
        const hasStock = cell ? parseYesNo(cell) : true
        return hasStock === undefined ? cell : hasStock ? 'Yes' : 'No'
    }
    return cell
}

type ImportPreviewProps = {
    data: ImportData
    // In the same order as the rows
    results: ImportResult[]
}

// What would happen with each row of a file
export default function ImportPreview({ data, results }: ImportPreviewProps){
    const [filter, setFilter] = useState<Filter>('all')
    const [limit, setLimit] = useState(countStep)
    const count = (status: ImportStatus) => results.filter((result) => result.status === status).length
    const filterItems = [
        { value: 'all' as Filter, label: `All (${results.length})` },
        ...statusOrder.map((status) => ({ value: status as Filter, label: `${importStatuses[status].label} (${count(status)})` }))
    ]
    const rows = data.rows.map((row, index) => ({ ...row, ...results[index] }))
    const shownRows = statusOrder.flatMap((status) => filter === 'all' || filter === status ? rows.filter((row) => row.status === status) : [])
    // These two are filled in when the file doesn't have them
    const columns = importColumnNames.filter((name) => data.columns.includes(name) || name === 'unit' || name === 'hasStock')

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex items-center gap-2'>
                <Label htmlFor='import-status-filter'>Status</Label>
                <Select items={filterItems} value={filter} onValueChange={(value) => { setFilter(value ?? 'all'); setLimit(countStep) }}>
                    <SelectTrigger id='import-status-filter' className='w-48'>
                        <SelectValue/>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectGroup>
                    </SelectContent>
                </Select>
            </div>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className='w-12'>Row</TableHead>
                            <TableHead>Status</TableHead>
                            {columns.map((name) => <TableHead key={name} className={cn(numberColumns.includes(name) && 'text-right')}>{importColumns[name].label}</TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {shownRows.slice(0, limit).map(({ row, cells, status, problems }) => (
                            <TableRow key={row}>
                                <TableCell className='align-top text-muted-foreground tabular-nums'>{row}</TableCell>
                                <TableCell className={cn('align-top whitespace-normal', problems.length > 0 && 'min-w-64')}>
                                    <Badge variant={importStatuses[status].variant}>{importStatuses[status].label}</Badge>
                                    {problems.length > 0 && <ul className='mt-1 grid gap-1 text-sm text-red-500'>{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
                                </TableCell>
                                {columns.map((name) => (
                                    <TableCell key={name} className={cn('max-w-64 truncate align-top', name === 'name' && 'min-w-40 font-medium whitespace-normal wrap-anywhere', numberColumns.includes(name) && 'text-right tabular-nums')}>
                                        {getCellText(name, cells[data.columns.indexOf(name)] ?? '')}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                        {shownRows.length === 0 && <TableEmptyRow colSpan={columns.length + 2}>No rows with this status.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            <ShowMoreButton total={shownRows.length} limit={limit} onChange={setLimit}/>
        </div>
    )
}
