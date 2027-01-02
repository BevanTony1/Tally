'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import PrintReceiptButton from './PrintReceiptButton'
import ReturnStateBadge from './ReturnStateBadge'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { formatCents, lineCents, toCents } from '@/app/lib/amounts'
import { invoiceRoute } from '@/app/lib/invoice-options'
import { units, type Unit } from '@/app/lib/item-options'
import type { PaidPart } from '@/app/lib/payment-options'
import { refundedByText } from '@/app/lib/return-options'
import { toCashPart } from '@/app/lib/sale-options'
import { taxLabel, type TaxMode } from '@/app/lib/tax-options'

type SaleDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    // What the user can do on the Returns page
    canOpenReturns: boolean
    canReturn: boolean
    canOpenInvoices: boolean
    sale: {
        id: number, date: string, total: string, taxMode: TaxMode, taxName: string, taxRate: string, taxAmount: string
        payments: PaidPart[], received: string, customer: string | null, location: string, createdBy: string | null
        // Null when it was paid at the counter
        invoiceId: number | null
        lines: { id: number, name: string, unit: Unit, price: string, quantity: string, returned: string, remaining: string }[]
        returns: { id: number, date: string, refundedBy: string, total: string, refunded: string }[]
    }
}

export default function SaleDetails({ sale, showLocation, canOpenReturns, canReturn, canOpenInvoices }: SaleDetailsProps){
    const showAmount = useAmounts()
    const total = toCents(sale.total)!
    const cash = toCashPart(sale, sale.payments)
    const isSplit = sale.payments.length > 1
    const hasReturns = sale.returns.length > 0
    const hasLeft = sale.lines.some((line) => line.remaining !== '0')
    const tax = taxLabel({ name: sale.taxName, rate: sale.taxRate })
    const amounts = [
        ...(sale.taxMode === 'added' ? [{ label: 'Subtotal', amount: formatCents(total - toCents(sale.taxAmount)!) }, { label: tax, amount: sale.taxAmount }] : []),
        { label: 'Total', amount: sale.total },
        ...(sale.taxMode === 'included' ? [{ label: `Includes ${tax}`, amount: sale.taxAmount }] : [])
    ]

    return(
        <FormCard>
            <FormHeader title={`Sale #${sale.id}`} description={hasReturns ? <ReturnStateBadge state={hasLeft ? 'partial' : 'full'}/> : 'What was sold can\'t be changed.'}>
                {sale.invoiceId === null && <PrintReceiptButton type='sale' id={sale.id}/>}
                {canReturn && hasLeft && <Button variant='outline' nativeButton={false} render={<Link href={`/return/new?sale=${sale.id}`}/>}>Return items</Button>}
            </FormHeader>
            <DetailList details={[
                { label: 'Date', text: sale.date },
                ...(showLocation ? [{ label: 'Location', text: sale.location }] : []),
                { label: 'Customer', text: sale.customer },
                { label: 'Cashier', text: sale.createdBy },
                { label: 'Payment', text: sale.invoiceId !== null ? (canOpenInvoices ? <Link href={`${invoiceRoute}/${sale.invoiceId}`} className='underline'>Invoice #{sale.invoiceId}</Link> : `Invoice #${sale.invoiceId}`) : sale.payments.map(({ name, amount }) => isSplit ? `${name} ${showAmount(amount)}` : name).join(', ') },
                ...(cash ? [
                    { label: isSplit ? 'Cash received' : 'Received', text: showAmount(cash.received) },
                    { label: 'Change', text: showAmount(cash.change) }
                ] : [])
            ]}/>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='text-right'>Quantity</TableHead>
                        {hasReturns && <TableHead className='text-right'>Came back</TableHead>}
                        {hasReturns && <TableHead className='text-right'>Left</TableHead>}
                        <TableHead className='text-right'>Price</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sale.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.name}</TableCell>
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                            {hasReturns && <TableCell className='text-right tabular-nums'>{line.returned}</TableCell>}
                            {hasReturns && <TableCell className='text-right tabular-nums'>{line.remaining}</TableCell>}
                            <TableCell className='text-right tabular-nums'>{showAmount(line.price)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(formatCents(lineCents(line.quantity, line.price)!))}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    {amounts.map(({ label, amount }) => (
                        <TableRow key={label}>
                            <TableCell colSpan={hasReturns ? 7 : 5}>{label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(amount)}</TableCell>
                        </TableRow>
                    ))}
                </TableFooter>
            </Table>
            {hasReturns && (
                <div className='grid gap-3'>
                    <h2 className='text-sm font-medium'>Returns</h2>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Return</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Refunded by</TableHead>
                                <TableHead className='text-right'>{sale.invoiceId === null ? 'Refund' : 'Amount'}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sale.returns.map((row, index) => (
                                <TableRow key={row.id}>
                                    <TableIndexCell index={index}/>
                                    <TableCell className='font-medium'>{canOpenReturns ? <Link href={`/return/${row.id}`} className='hover:underline'>#{row.id}</Link> : `#${row.id}`}</TableCell>
                                    <TableCell className='tabular-nums'>{row.date}</TableCell>
                                    <TableCell className='max-w-48 truncate'>{refundedByText(row)}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(row.total)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                        <TableFooter>
                            <TableRow>
                                <TableCell colSpan={4}>Left after returns</TableCell>
                                <TableCell className='text-right tabular-nums'>{showAmount(formatCents(sale.returns.reduce((left, row) => left - toCents(row.total)!, total)))}</TableCell>
                            </TableRow>
                        </TableFooter>
                    </Table>
                </div>
            )}
        </FormCard>
    )
}
