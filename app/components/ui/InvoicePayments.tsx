'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DeleteDialog from './DeleteDialog'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { removeInvoicePayment } from '@/app/actions/invoices'
import { billLeft } from '@/app/lib/bill-options'
import { toBillAmounts, type InvoiceAmounts } from '@/app/lib/invoice-options'
import { refundedByText } from '@/app/lib/return-options'
import { cn } from '@/lib/utils'

type InvoicePaymentsProps = {
    invoice: InvoiceAmounts & {
        payments: { id: number, date: string, amount: string, method: string, note: string, createdBy: string | null }[]
        returns: { id: number, date: string, total: string, refunded: string, refundedBy: string }[]
    }
    canDelete: boolean
    canOpenReturns: boolean
}

export default function InvoicePayments({ invoice, canDelete, canOpenReturns }: InvoicePaymentsProps){
    const showAmount = useAmounts()
    const hasReturns = invoice.returns.length > 0
    const rows = [
        { label: 'Total', text: showAmount(invoice.total) },
        ...(hasReturns ? [{ label: 'Came back', text: `- ${showAmount(invoice.returned)}` }] : []),
        { label: 'Paid', text: `- ${showAmount(invoice.paid)}` },
        ...(Number(invoice.refunded) > 0 ? [{ label: 'Given back', text: `+ ${showAmount(invoice.refunded)}` }] : []),
        { label: 'Left to pay', text: showAmount(billLeft(toBillAmounts(invoice))), isTotal: true }
    ]

    return(
        <FormCard>
            <FormHeader level={2} title='Payments'>{null}</FormHeader>
            <dl className='grid gap-2 rounded-lg bg-muted/50 p-3 text-sm'>
                {rows.map(({ label, text, isTotal }) => (
                    <div key={label} className={cn('flex items-baseline justify-between gap-4', isTotal && 'text-base font-medium')}>
                        <dt>{label}</dt>
                        <dd className='tabular-nums'>{text}</dd>
                    </div>
                ))}
            </dl>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Date</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Note</TableHead>
                        <TableHead>Added by</TableHead>
                        {canDelete && <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {invoice.payments.map((payment, index) => (
                        <TableRow key={payment.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='tabular-nums'>{payment.date}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(payment.amount)}</TableCell>
                            <TableCell className='max-w-48 truncate'>{payment.method}</TableCell>
                            <TableCell className='min-w-24 whitespace-normal wrap-anywhere'>{payment.note}</TableCell>
                            <TableCell className='max-w-48 truncate text-muted-foreground'>{payment.createdBy}</TableCell>
                            {canDelete && (
                                <TableCell>
                                    <DeleteDialog
                                      title='Remove this payment?'
                                      description={<>The payment of <span className='font-medium text-foreground'>{showAmount(payment.amount)}</span> on {payment.date} will be removed, and is left to pay again. This can&apos;t be undone.</>}
                                      label='Remove'
                                      pendingLabel='Removing...'
                                      onDelete={() => removeInvoicePayment(payment.id)}
                                    />
                                </TableCell>
                            )}
                        </TableRow>
                    ))}
                    {invoice.payments.length === 0 && <TableEmptyRow colSpan={canDelete ? 7 : 6}>Nothing was paid yet.</TableEmptyRow>}
                </TableBody>
            </Table>
            {hasReturns && (
                <div className='grid gap-3'>
                    <h3 className='text-sm font-medium'>Returns</h3>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Return</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead className='text-right'>Came back</TableHead>
                                <TableHead className='text-right'>Given back</TableHead>
                                <TableHead>Refunded by</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {invoice.returns.map((row, index) => (
                                <TableRow key={row.id}>
                                    <TableIndexCell index={index}/>
                                    <TableCell className='font-medium'>{canOpenReturns ? <Link href={`/return/${row.id}`} className='hover:underline'>#{row.id}</Link> : `#${row.id}`}</TableCell>
                                    <TableCell className='tabular-nums'>{row.date}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(row.total)}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(row.refunded)}</TableCell>
                                    <TableCell className='max-w-48 truncate'>{refundedByText(row)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}
        </FormCard>
    )
}
