import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitCell from './UnitCell'
import { billRoute } from '@/app/lib/bill-options'
import type { Unit } from '@/app/lib/item-options'

type ReceiptDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    // The bill it is on, or null without one. Undefined for who can't open the bills.
    billId: number | null | undefined
    canAddBill: boolean
    receipt: {
        id: number, orderId: number, supplier: string, date: string, location: string, note: string, createdBy: string | null
        lines: { id: number, item: string, sku: string, unit: Unit, ownUnit: Unit, unitSize: string, quantity: string }[]
    }
}

export default function ReceiptDetails({ receipt, showLocation, billId, canAddBill }: ReceiptDetailsProps){
    return(
        <FormCard>
            <FormHeader title={`Receipt #${receipt.id}`} description='Added to the stock. Fix a mistake with a stock entry.'>{billId === null && canAddBill && <Button nativeButton={false} render={<Link href={`${billRoute}/new?receipt=${receipt.id}`}/>}>Add bill</Button>}</FormHeader>
            <DetailList details={[
                { label: 'Purchase order', text: `#${receipt.orderId}` },
                { label: 'Supplier', text: receipt.supplier },
                { label: 'Date', text: receipt.date },
                ...(showLocation ? [{ label: 'Location', text: receipt.location }] : []),
                { label: 'Received by', text: receipt.createdBy },
                { label: 'Delivery note', text: receipt.note },
                ...(billId === undefined ? [] : [{ label: 'Bill', text: billId === null ? 'No bill yet' : <Link href={`${billRoute}/${billId}`} className='underline'>#{billId}</Link> }])
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Received</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {receipt.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.item}</TableCell>
                            <TableCell className='text-muted-foreground'>{line.sku}</TableCell>
                            <UnitCell line={line}/>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </FormCard>
    )
}
