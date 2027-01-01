'use client'
import Link from 'next/link'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import { groupThousands } from '@/app/lib/amounts'
import OrderStatusBadge from './OrderStatusBadge'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { PurchaseListData } from '@/app/lib/list-data'
import { orderStatuses, orderStatusNames, type OrderStatus } from '@/app/lib/purchase-options'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const getSearchColumns = (showAmount: (amount: string) => string): SearchColumn<PurchaseListData['orders'][number]>[] => [
    { key: 'order', label: 'Order', getText: (order) => `#${order.id}` },
    { key: 'supplier', label: 'Supplier', getText: (order) => order.supplier },
    { key: 'orderDate', label: 'Order date', getText: (order) => order.orderDate },
    { key: 'expectedDate', label: 'Expected', getText: (order) => order.expectedDate ?? '' },
    { key: 'status', label: 'Status', getText: (order) => orderStatuses[order.status].label },
    { key: 'total', label: 'Total', getText: (order) => [showAmount(order.total), groupThousands(order.total), order.total] },
    { key: 'createdBy', label: 'Added by', getText: (order) => order.createdBy ?? '' }
]

const filterItems: { value: OrderStatus | 'all', label: string }[] = [{ value: 'all', label: 'All' }, ...orderStatusNames.map((name) => ({ value: name, label: orderStatuses[name].label }))]

export default function PurchaseList({ userId, orders, hasOlder }: PurchaseListData){
    const showAmount = useAmounts()
    const [statusFilter, setStatusFilter] = useSavedFilter(userId, 'purchase-status', filterItems.map((item) => item.value), 'all')
    const filteredOrders = statusFilter === 'all' ? orders : orders.filter((order) => order.status === statusFilter)
    const { results, search } = useTableSearch(filteredOrders, getSearchColumns(showAmount))
    // The search and the filter only see the loaded orders, so an older one can still match
    const scope = hasOlder ? `None of the newest ${orders.length} purchase orders` : 'No purchase orders'

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search purchase orders'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='status-filter'>Status</Label>
                    <Select items={filterItems} value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger id='status-filter' className='w-40'>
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
                            <TableHead>Order</TableHead>
                            <TableHead>Supplier</TableHead>
                            <TableHead>Order date</TableHead>
                            <TableHead>Expected</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className='text-right'>Total</TableHead>
                            <TableHead>Added by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((order, index) => (
                            <TableRow key={order.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='font-medium'><Link href={`/purchase/${order.id}`} className='hover:underline'>#{order.id}</Link></TableCell>
                                <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{order.supplier}</TableCell>
                                <TableCell className='tabular-nums'>{order.orderDate}</TableCell>
                                <TableCell className='tabular-nums'>{order.expectedDate}</TableCell>
                                <TableCell><OrderStatusBadge status={order.status}/></TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(order.total)}</TableCell>
                                <TableCell className='max-w-48 truncate text-muted-foreground'>{order.createdBy}</TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={8}>{orders.length === 0 ? 'No purchase orders yet.' : filteredOrders.length === 0 ? `${scope} ${hasOlder ? 'have' : 'with'} this status.` : `${scope} match your search.`}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            {hasOlder && <p className='text-sm text-muted-foreground'>These are the newest {orders.length} orders.</p>}
        </div>
    )
}
