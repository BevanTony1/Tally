'use client'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { units } from '@/app/lib/item-options'
import type { StockListData } from '@/app/lib/list-data'
import { stockEntryTypeNames, stockEntryTypes, type StockEntryType } from '@/app/lib/stock-options'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type StockEntry = StockListData['entries'][number]

// With a plus, because the ones below zero have a minus
const quantityText = (entry: StockEntry) => entry.quantity.startsWith('-') ? entry.quantity : `+${entry.quantity}`

const searchColumns: SearchColumn<StockEntry>[] = [
    { key: 'date', label: 'Date', getText: (entry) => entry.date },
    { key: 'item', label: 'Item', getText: (entry) => entry.item },
    { key: 'sku', label: 'SKU', getText: (entry) => entry.sku },
    { key: 'type', label: 'Type', getText: (entry) => stockEntryTypes[entry.type].label },
    { key: 'quantity', label: 'Quantity', getText: quantityText },
    { key: 'unit', label: 'Unit', getText: (entry) => units[entry.unit].label },
    { key: 'location', label: 'Location', getText: (entry) => entry.location },
    { key: 'reason', label: 'Reason', getText: (entry) => entry.reason },
    { key: 'createdBy', label: 'Added by', getText: (entry) => entry.createdBy ?? '' }
]

const filterItems: { value: StockEntryType | 'all', label: string }[] = [{ value: 'all', label: 'All' }, ...stockEntryTypeNames.map((name) => ({ value: name, label: stockEntryTypes[name].label }))]

const columnsWithoutLocation = searchColumns.filter((column) => column.key !== 'location')

export default function StockList({ userId, entries, hasOlder, showLocation }: StockListData){
    const [typeFilter, setTypeFilter] = useSavedFilter(userId, 'stock-type', filterItems.map((item) => item.value), 'all')
    const filteredEntries = typeFilter === 'all' ? entries : entries.filter((entry) => entry.type === typeFilter)
    const { results, search } = useTableSearch(filteredEntries, showLocation ? searchColumns : columnsWithoutLocation)
    // The search and the filter only see the loaded entries, so an older one can still match
    const scope = hasOlder ? `None of the newest ${entries.length} stock entries` : 'No stock entries'
    const emptyText = entries.length === 0 ? 'No stock entries yet.' : filteredEntries.length === 0 ? `${scope} ${hasOlder ? 'are ' : ''}of this type.` : `${scope} match your search.`

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search stock entries'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='type-filter'>Type</Label>
                    <Select items={filterItems} value={typeFilter} onValueChange={setTypeFilter}>
                        <SelectTrigger id='type-filter' className='w-32'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Date</TableHead>
                            <TableHead>Item</TableHead>
                            <TableHead>SKU</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead className='text-right'>Quantity</TableHead>
                            <TableHead>Unit</TableHead>
                            {showLocation && <TableHead>Location</TableHead>}
                            <TableHead>Reason</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((entry, index) => (
                            <TableRow key={entry.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='tabular-nums'>{entry.date}</TableCell>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{entry.item}</TableCell>
                                <TableCell className='text-muted-foreground'>{entry.sku}</TableCell>
                                <TableCell><Badge variant={stockEntryTypes[entry.type].isIn ? 'default' : 'orange'}>{stockEntryTypes[entry.type].label}</Badge></TableCell>
                                <TableCell className='text-right tabular-nums'>{quantityText(entry)}</TableCell>
                                <TableCell>{units[entry.unit].label}</TableCell>
                                {showLocation && <TableCell className='max-w-48 truncate'>{entry.location}</TableCell>}
                                <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{entry.reason}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{entry.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showLocation ? 10 : 9}>{emptyText}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {entries.length} entries. Older ones still count for what is on hand.</p>}
        </div>
    )
}
