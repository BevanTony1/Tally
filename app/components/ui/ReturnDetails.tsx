'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import PrintReceiptButton from './PrintReceiptButton'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { units, type Unit } from '@/app/lib/item-options'
import { formatCents, toCents } from '@/app/lib/amounts'
import { refundedByText } from '@/app/lib/return-options'
import { taxLabel, type TaxMode } from '@/app/lib/tax-options'

type ReturnDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    canOpenSale: boolean
    details: {
        id: number, saleId: number, date: string, customer: string | null, location: string, refundedBy: string, total: string, refunded: string
        taxMode: TaxMode, taxName: string, taxRate: string, taxAmount: string, note: string, createdBy: string | null
        lines: { id: number, name: string, unit: Unit, price: string, quantity: string, amount: string, isRestocked: boolean }[]
    }
}

export default function ReturnDetails({ details, showLocation, canOpenSale }: ReturnDetailsProps){
    const showAmount = useAmounts()
    const tax = taxLabel({ name: details.taxName, rate: details.taxRate })
    // What was still to be paid on an invoice
    const takenOff = toCents(details.total)! - toCents(details.refunded)!
    const amounts = [
        ...(details.taxMode === 'added' ? [{ label: tax, amount: details.taxAmount }] : []),
        { label: takenOff > BigInt(0) ? 'Came back' : 'Refund', amount: details.total },
        ...(details.taxMode === 'included' ? [{ label: `Includes ${tax}`, amount: details.taxAmount }] : []),
        ...(takenOff > BigInt(0) ? [{ label: 'Taken off the invoice', amount: formatCents(takenOff) }, { label: 'Refund', amount: details.refunded }] : [])
    ]

    return(
        <FormCard>
            <FormHeader title={`Return #${details.id}`} description='This can&apos;t be changed. To correct it, sell the items again.'>
                <PrintReceiptButton type='return' id={details.id}/>
                {canOpenSale && <Button variant='outline' nativeButton={false} render={<Link href={`/sale/${details.saleId}`}/>}>View sale</Button>}
            </FormHeader>
            <DetailList details={[
                { label: 'Sale', text: `#${details.saleId}` },
                { label: 'Date', text: details.date },
                { label: 'Customer', text: details.customer },
                ...(showLocation ? [{ label: 'Location', text: details.location }] : []),
                { label: 'Refunded by', text: refundedByText(details) },
                { label: 'Added by', text: details.createdBy },
                { label: 'Note', text: details.note }
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead>Back in stock</TableHead>
                        <TableHead className='text-right'>Came back</TableHead>
                        <TableHead className='text-right'>Price</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {details.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.name}</TableCell>
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell>{line.isRestocked ? 'Yes' : 'No'}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(line.price)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(line.amount)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    {amounts.map(({ label, amount }) => (
                        <TableRow key={label}>
                            <TableCell colSpan={6}>{label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(amount)}</TableCell>
                        </TableRow>
                    ))}
                </TableFooter>
            </Table>
        </FormCard>
    )
}
