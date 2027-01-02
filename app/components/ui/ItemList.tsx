'use client'
import Link from 'next/link'
import { RiPencilLine, RiUploadLine } from '@remixicon/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import { groupThousands } from '@/app/lib/amounts'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { calculateMargin, marginText } from '@/app/lib/cost-options'
import { importRoute } from '@/app/lib/import-options'
import { lowStockLabel, stockLabel, units } from '@/app/lib/item-options'
import type { ItemListData } from '@/app/lib/list-data'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'
import { cn } from '@/lib/utils'

type Item = ItemListData['items'][number] & { margin: ReturnType<typeof calculateMargin> }

const getSearchColumns = (showAmount: (amount: string) => string, showCosts: boolean): SearchColumn<Item>[] => [
    { key: 'name', label: 'Name', getText: (item) => item.name },
    { key: 'sku', label: 'SKU', getText: (item) => item.sku },
    // Not in the table, but a scan finds the item
    { key: 'barcode', label: 'Barcode', getText: (item) => item.barcodes.map(({ code }) => code) },
    { key: 'category', label: 'Category', getText: (item) => item.category },
    { key: 'unit', label: 'Unit', getText: (item) => units[item.unit].label },
    { key: 'price', label: 'Price', getText: (item) => item.price === null ? '' : [showAmount(item.price), groupThousands(item.price), item.price] },
    ...(showCosts ? [
        { key: 'cost', label: 'Cost', getText: (item: Item) => item.cost === null ? '' : [showAmount(item.cost), groupThousands(item.cost), item.cost] },
        { key: 'margin', label: 'Margin', getText: (item: Item) => item.margin ? marginText(item.margin, showAmount) : '' }
    ] : []),
    { key: 'stock', label: 'Stock', getText: (item) => item.isLow ? lowStockLabel : stockLabel(item.hasStock) },
    { key: 'onHand', label: 'On hand', getText: (item) => item.hasStock ? item.onHand : '' },
    { key: 'createdBy', label: 'Added by', getText: (item) => item.createdBy ?? '' }
]

const stockFilters = {
    all: { label: 'All', emptyMessage: 'No items yet.', test: () => true },
    stock: { label: stockLabel(true), emptyMessage: 'No items have stock.', test: (item: Item) => item.hasStock },
    low: { label: lowStockLabel, emptyMessage: 'No items are below their minimum stock.', test: (item: Item) => item.isLow },
    noStock: { label: stockLabel(false), emptyMessage: 'No items are without stock.', test: (item: Item) => !item.hasStock }
}

type StockFilter = keyof typeof stockFilters

const filterItems = (Object.keys(stockFilters) as StockFilter[]).map((name) => ({ value: name, label: stockFilters[name].label }))

export default function ItemList({ userId, items: savedItems, marginTax, canCreate, canEdit }: ItemListData){
    const showAmount = useAmounts()
    const showCosts = marginTax !== null
    const items = savedItems.map((item) => ({ ...item, margin: calculateMargin(item.price, item.cost, marginTax) }))
    const [stockFilter, setStockFilter] = useSavedFilter(userId, 'item-stock', filterItems.map((item) => item.value), 'all')
    const filter = stockFilters[stockFilter]
    const filteredItems = items.filter(filter.test)
    const { results, search } = useTableSearch(filteredItems, getSearchColumns(showAmount, showCosts))

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search items'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='stock-filter'>Stock</Label>
                    <Select items={filterItems} value={stockFilter} onValueChange={setStockFilter}>
                        <SelectTrigger id='stock-filter' className='w-32'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            {filterItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                {canCreate && <Button variant='outline' nativeButton={false} className='sm:ml-auto' render={<Link href={importRoute}/>}><RiUploadLine/>Import</Button>}
            </div>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>SKU</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className='text-right'>Price</TableHead>
                            {showCosts && <TableHead className='text-right'>Cost</TableHead>}
                            {showCosts && <TableHead className='text-right'>Margin</TableHead>}
                            <TableHead>Stock</TableHead>
                            <TableHead className='text-right'>On hand</TableHead>
                            <TableHead>Added by</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((item, index) => (
                            <TableRow key={item.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                    <Link href={`/item/${item.id}`} className='hover:underline'>{item.name}</Link>
                                </TableCell>
                                <TableCell className='text-muted-foreground'>{item.sku}</TableCell>
                                <TableCell className='max-w-48 truncate'>{item.category}</TableCell>
                                <TableCell>{units[item.unit].label}</TableCell>
                                <TableCell className='text-right tabular-nums'>{item.price !== null && showAmount(item.price)}</TableCell>
                                {showCosts && <TableCell className='text-right tabular-nums'>{item.cost !== null && showAmount(item.cost)}</TableCell>}
                                {showCosts && <TableCell className={cn('text-right tabular-nums', item.margin?.isLoss && 'text-red-500')}>{item.margin && marginText(item.margin, showAmount)}</TableCell>}
                                <TableCell><Badge variant={item.isLow ? 'orange' : item.hasStock ? 'default' : 'outline'}>{item.isLow ? lowStockLabel : stockLabel(item.hasStock)}</Badge></TableCell>
                                <TableCell className='text-right tabular-nums'>{item.hasStock && item.onHand}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{item.createdBy}</TableCell>
                                <TableCell>
                                    {canEdit && (
                                        <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`/item/${item.id}`}/>} aria-label={`Edit ${item.name}`}>
                                            <RiPencilLine/>
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={showCosts ? 12 : 10}>{items.length === 0 ? 'No items yet.' : filteredItems.length === 0 ? filter.emptyMessage : 'No items match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
