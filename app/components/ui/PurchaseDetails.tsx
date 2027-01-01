'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import CancelOrderButton from './CancelOrderButton'
import { useAmounts } from './CurrencyProvider'
import DeleteOrderButton from './DeleteOrderButton'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import OrderStatusBadge from './OrderStatusBadge'
import OrderStatusButton from './OrderStatusButton'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitCell from './UnitCell'
import type { Unit } from '@/app/lib/item-options'
import { lineAmount, openOrderStatuses, orderTotal, type OrderStatus } from '@/app/lib/purchase-options'

type PurchaseDetailsProps = {
    order: {
        id: number, supplier: string, orderDate: string, expectedDate: string | null, status: OrderStatus, notes: string, createdBy: string | null
        lines: { id: number, item: string, sku: string, unit: Unit, ownUnit: Unit, unitSize: string, quantity: string, cost: string, received: string }[]
    }
    canEdit: boolean
    canDelete: boolean
    canReceive: boolean
}

// An order that was placed, or a draft for users who can't edit it
export default function PurchaseDetails({ order, canEdit, canDelete, canReceive }: PurchaseDetailsProps){
    const showAmount = useAmounts()
    const isOpen = openOrderStatuses.includes(order.status)

    return(
        <FormCard>
            <FormHeader title={`Purchase order #${order.id}`} description={<OrderStatusBadge status={order.status}/>}>
                <ButtonGroup aria-label='Purchase order actions'>
                    {canDelete && order.status === 'draft' && <DeleteOrderButton orderId={order.id}/>}
                    {canEdit && isOpen && <CancelOrderButton orderId={order.id}/>}
                    {canEdit && order.status === 'ordered' && <OrderStatusButton orderId={order.id} status='draft' label='Back to draft'/>}
                    {canReceive && isOpen && <Button nativeButton={false} render={<Link href={`/receiving/new?order=${order.id}`}/>}>Receive</Button>}
                </ButtonGroup>
            </FormHeader>
            <DetailList details={[
                { label: 'Supplier', text: order.supplier },
                { label: 'Added by', text: order.createdBy },
                { label: 'Order date', text: order.orderDate },
                { label: 'Expected date', text: order.expectedDate },
                { label: 'Notes', text: order.notes }
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Ordered</TableHead>
                        <TableHead className='text-right'>Received</TableHead>
                        <TableHead className='text-right'>Cost per unit</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {order.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.item}</TableCell>
                            <TableCell className='text-muted-foreground'>{line.sku}</TableCell>
                            <UnitCell line={line}/>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.received}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(line.cost)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(lineAmount(line))}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    <TableRow>
                        <TableCell colSpan={7}>Total</TableCell>
                        <TableCell className='text-right tabular-nums'>{showAmount(orderTotal(order.lines))}</TableCell>
                    </TableRow>
                </TableFooter>
            </Table>
        </FormCard>
    )
}
