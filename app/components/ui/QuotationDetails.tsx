'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DeleteQuotationButton from './DeleteQuotationButton'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import PrintQuotationButton from './PrintQuotationButton'
import QuotationStatusBadge from './QuotationStatusBadge'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { invoiceRoute } from '@/app/lib/invoice-options'
import { units, type Unit } from '@/app/lib/item-options'
import { lineAmountText } from '@/app/lib/sale-line-options'
import { taxedTotals, type TaxedTotal } from '@/app/lib/tax-options'

type QuotationDetailsProps = {
    canDelete: boolean
    canInvoice: boolean
    canOpenInvoice: boolean
    quotation: TaxedTotal & {
        id: number, customer: string, date: string, validUntil: string, note: string, invoiceId: number | null, createdBy: string | null
        lines: { id: number, name: string, unit: Unit, price: string, quantity: string }[]
    }
}

// One that was invoiced, or any for users who can't edit it
export default function QuotationDetails({ quotation, canDelete, canInvoice, canOpenInvoice }: QuotationDetailsProps){
    const showAmount = useAmounts()

    return(
        <FormCard>
            <FormHeader title={`Quotation #${quotation.id}`} description={<QuotationStatusBadge quotation={quotation}/>}>
                {canDelete && <DeleteQuotationButton quotationId={quotation.id}/>}
                <PrintQuotationButton id={quotation.id}/>
                {canOpenInvoice && quotation.invoiceId !== null && <Button variant='outline' nativeButton={false} render={<Link href={`${invoiceRoute}/${quotation.invoiceId}`}/>}>View invoice</Button>}
                {canInvoice && <Button nativeButton={false} render={<Link href={`${invoiceRoute}/new?quotation=${quotation.id}`}/>}>Create invoice</Button>}
            </FormHeader>
            <DetailList details={[
                { label: 'Customer', text: quotation.customer },
                ...(quotation.invoiceId === null ? [] : [{ label: 'Invoice', text: `#${quotation.invoiceId}` }]),
                { label: 'Quotation date', text: quotation.date },
                { label: 'Valid until', text: quotation.validUntil },
                { label: 'Added by', text: quotation.createdBy },
                { label: 'Note', text: quotation.note }
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Quantity</TableHead>
                        <TableHead className='text-right'>Price</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {quotation.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.name}</TableCell>
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(line.price)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(lineAmountText(line)!)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    {taxedTotals(quotation).map(({ label, amount }) => (
                        <TableRow key={label}>
                            <TableCell colSpan={5}>{label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(amount)}</TableCell>
                        </TableRow>
                    ))}
                </TableFooter>
            </Table>
        </FormCard>
    )
}
