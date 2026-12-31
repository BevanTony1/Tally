'use client'
import { useState } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import CountDifferenceBadge from './CountDifferenceBadge'
import CountFilter from './CountFilter'
import CountStatusBadge from './CountStatusBadge'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocalTime from './LocalTime'
import ShowMoreButton from './ShowMoreButton'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { countStep, matchesCountFilter, scopeLabel, summarizeLines, type CountFilterName } from '@/app/lib/count-options'
import { units } from '@/app/lib/item-options'
import type { CountSheetData } from '@/app/lib/list-data'

export default function CountDetails({ count, finishedAt }: { count: CountSheetData, finishedAt: string }){
    const [filter, setFilter] = useState<CountFilterName>('all')
    const [limit, setLimit] = useState(countStep)
    const { counted, differences } = summarizeLines(count.lines)
    const results = count.lines.filter((line) => matchesCountFilter(line, filter))

    return(
        <FormCard>
            <FormHeader title={`Stock count #${count.id}`} description='This can&apos;t be changed. The differences are in the stock entries.'><CountStatusBadge isFinished/></FormHeader>
            <DetailList details={[
                ...(count.showLocation ? [{ label: 'Location', text: count.location }] : []),
                { label: 'Items', text: scopeLabel(count.category) },
                { label: 'Started', text: <LocalTime value={count.startedAt}/> },
                { label: 'Started by', text: count.createdBy },
                { label: 'Finished', text: <LocalTime value={finishedAt}/> },
                { label: 'Finished by', text: count.finishedBy },
                { label: 'Counted', text: `${counted} of ${count.lines.length}` },
                { label: 'Differences', text: String(differences) },
                { label: 'Note', text: count.note }
            ]}/>
            <CountFilter value={filter} onChange={(filter) => { setFilter(filter); setLimit(countStep) }}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Expected</TableHead>
                        <TableHead className='text-right'>Counted</TableHead>
                        <TableHead>Difference</TableHead>
                        <TableHead>Counted by</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {results.slice(0, limit).map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.item}</TableCell>
                            <TableCell className='text-muted-foreground'>{line.sku}</TableCell>
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.expected}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.counted}</TableCell>
                            <TableCell>{line.difference === null ? <span className='text-muted-foreground'>Not counted</span> : <CountDifferenceBadge difference={line.difference}/>}</TableCell>
                            <TableCell className='max-w-48 truncate text-muted-foreground'>{line.countedBy}</TableCell>
                        </TableRow>
                    ))}
                    {results.length === 0 && <TableEmptyRow colSpan={8}>{filter === 'different' ? 'No differences.' : 'No items here.'}</TableEmptyRow>}
                </TableBody>
            </Table>
            <ShowMoreButton total={results.length} limit={limit} onChange={setLimit}/>
        </FormCard>
    )
}
