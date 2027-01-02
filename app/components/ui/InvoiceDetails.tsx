'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import InvoiceStatusBadge from './InvoiceStatusBadge'
import PrintInvoiceButton from './PrintInvoiceButton'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { formatCents, lineCents, toCents } from '@/app/lib/amounts'
import type { InvoiceAmounts } from '@/app/lib/invoice-options'
import { units, type Unit } from '@/app/lib/item-options'
import { taxLabel, type TaxMode } from '@/app/lib/tax-options'

type InvoiceDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    // The due date and the note are below in a form for who can change them
    canEdit: boolean
    canOpenSale: boolean
    canReturn: boolean
    invoice: InvoiceAmounts & {
        id: number, saleId: number, customer: string | null, date: string, dueDate: string, isReturned: boolean, location: string, note: string, createdBy: string | null
        taxMode: TaxMode, taxName: string, taxRate: string, taxAmount: string
        lines: { id: number, name: string, unit: Unit, price: string, quantity: string, returned: string, remaining: string }[]
    }
}

export default function InvoiceDetails({ invoice, showLocation, canEdit, canOpenSale, canReturn }: InvoiceDetailsProps){
    const showAmount = useAmounts()
    const hasReturns = invoice.lines.some((line) => line.returned !== '0')
    const hasLeft = invoice.lines.some((line) => line.remaining !== '0')
    const tax = taxLabel({ name: invoice.taxName, rate: invoice.taxRate })
    const amounts = [
        ...(invoice.taxMode === 'added' ? [{ label: 'Subtotal', amount: formatCents(toCents(invoice.total)! - toCents(invoice.taxAmount)!) }, { label: tax, amount: invoice.taxAmount }] : []),
        { label: 'Total', amount: invoice.total },
        ...(invoice.taxMode === 'included' ? [{ label: `Includes ${tax}`, amount: invoice.taxAmount }] : [])
    ]

    return(
        <FormCard>
            <FormHeader title={`Invoice #${invoice.id}`} description={<InvoiceStatusBadge invoice={invoice}/>}>
                <PrintInvoiceButton id={invoice.id}/>
                {canOpenSale && <Button variant='outline' nativeButton={false} render={<Link href={`/sale/${invoice.saleId}`}/>}>View sale</Button>}
                {canReturn && hasLeft && <Button variant='outline' nativeButton={false} render={<Link href={`/return/new?sale=${invoice.saleId}`}/>}>Return items</Button>}
            </FormHeader>
            <DetailList details={[
                { label: 'Customer', text: invoice.customer },
                { label: 'Sale', text: `#${invoice.saleId}` },
                { label: 'Invoice date', text: invoice.date },
                ...(canEdit ? [] : [{ label: 'Due date', text: invoice.dueDate }]),
                ...(showLocation ? [{ label: 'Location', text: invoice.location }] : []),
                { label: 'Added by', text: invoice.createdBy },
                ...(canEdit ? [] : [{ label: 'Note', text: invoice.note }])
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Quantity</TableHead>
                        {hasReturns && <TableHead className='text-right'>Came back</TableHead>}
                        <TableHead className='text-right'>Price</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {invoice.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.name}</TableCell>
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                            {hasReturns && <TableCell className='text-right tabular-nums'>{line.returned}</TableCell>}
                            <TableCell className='text-right tabular-nums'>{showAmount(line.price)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(formatCents(lineCents(line.quantity, line.price)!))}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    {amounts.map(({ label, amount }) => (
                        <TableRow key={label}>
                            <TableCell colSpan={hasReturns ? 6 : 5}>{label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(amount)}</TableCell>
                        </TableRow>
                    ))}
                </TableFooter>
            </Table>
        </FormCard>
    )
}
