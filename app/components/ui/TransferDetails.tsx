import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { units, type Unit } from '@/app/lib/item-options'

type TransferDetailsProps = {
    transfer: {
        id: number, from: string, to: string, date: string, note: string, createdBy: string | null
        lines: { id: number, item: string, sku: string, unit: Unit, quantity: string }[]
    }
}

export default function TransferDetails({ transfer }: TransferDetailsProps){
    return(
        <FormCard>
            <FormHeader title={`Stock transfer #${transfer.id}`} description='This can&apos;t be changed. Move it back to fix a mistake.'>{null}</FormHeader>
            <DetailList details={[
                { label: 'From', text: transfer.from },
                { label: 'To', text: transfer.to },
                { label: 'Date', text: transfer.date },
                { label: 'Moved by', text: transfer.createdBy },
                { label: 'Note', text: transfer.note }
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Moved</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {transfer.lines.map((line, index) => (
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
