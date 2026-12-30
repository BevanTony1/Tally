import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { units, type Unit } from '@/app/lib/item-options'

type ReceiptDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    receipt: {
        id: number, orderId: number, supplier: string, date: string, location: string, note: string, createdBy: string | null
        lines: { id: number, item: string, sku: string, unit: Unit, quantity: string }[]
    }
}

export default function ReceiptDetails({ receipt, showLocation }: ReceiptDetailsProps){
    return(
        <FormCard>
            <FormHeader title={`Receipt #${receipt.id}`} description='Added to the stock. Fix a mistake with a stock entry.'>{null}</FormHeader>
            <DetailList details={[
                { label: 'Purchase order', text: `#${receipt.orderId}` },
                { label: 'Supplier', text: receipt.supplier },
                { label: 'Date', text: receipt.date },
                ...(showLocation ? [{ label: 'Location', text: receipt.location }] : []),
                { label: 'Received by', text: receipt.createdBy },
                { label: 'Delivery note', text: receipt.note }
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
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </FormCard>
    )
}
