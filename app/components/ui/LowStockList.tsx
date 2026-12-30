'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { units } from '@/app/lib/item-options'
import type { LowStockListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<LowStockListData['items'][number]>[] = [
    { key: 'name', label: 'Item', getText: (item) => item.name },
    { key: 'sku', label: 'SKU', getText: (item) => item.sku },
    { key: 'category', label: 'Category', getText: (item) => item.category },
    { key: 'unit', label: 'Unit', getText: (item) => units[item.unit].label },
    { key: 'onHand', label: 'On hand', getText: (item) => item.onHand },
    { key: 'minimum', label: 'Minimum', getText: (item) => item.minimumStock },
    { key: 'short', label: 'Short', getText: (item) => item.short },
    { key: 'onOrder', label: 'On order', getText: (item) => item.onOrder }
]

export default function LowStockList({ items, canOpenItems }: LowStockListData){
    const { results, search } = useTableSearch(items, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search low stock'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Item</TableHead>
                            <TableHead>SKU</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className='text-right'>On hand</TableHead>
                            <TableHead className='text-right'>Minimum</TableHead>
                            <TableHead className='text-right'>Short</TableHead>
                            <TableHead className='text-right'>On order</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((item, index) => (
                            <TableRow key={item.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                    {canOpenItems ? <Link href={`/item/${item.id}`} className='hover:underline'>{item.name}</Link> : item.name}
                                </TableCell>
                                <TableCell className='text-muted-foreground'>{item.sku}</TableCell>
                                <TableCell className='max-w-48 truncate'>{item.category}</TableCell>
                                <TableCell>{units[item.unit].label}</TableCell>
                                <TableCell className='text-right tabular-nums'>{item.onHand}</TableCell>
                                <TableCell className='text-right tabular-nums'>{item.minimumStock}</TableCell>
                                <TableCell className='text-right tabular-nums'>{item.short}</TableCell>
                                <TableCell className='text-right tabular-nums'>{item.onOrder}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={9}>{items.length === 0 ? 'Nothing is below its minimum stock.' : 'No items match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
