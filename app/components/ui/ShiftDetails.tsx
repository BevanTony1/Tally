'use client'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DetailList from './DetailList'
import DifferenceBadge from './DifferenceBadge'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocalTime from './LocalTime'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { cn } from '@/lib/utils'

type ShiftDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    // The note is below in a form for who can change it
    showNote: boolean
    shift: {
        id: number, cashier: string | null, location: string, openedAt: string, closedAt: string | null, closedBy: string | null, startingAmount: string, note: string
        // Empty while it is open
        expected: string | null, counted: string | null, difference: string | null
        totals: {
            saleCount: number, cashSales: string, cashInvoices: string, cashRefunds: string, cashIn: string, cashOut: string
            // By payment method, without cash. What was paid on invoices is in the sales.
            others: { key: string, name: string, sales: string, refunds: string }[]
        } | null
        movements: { id: number, amount: string, reason: string, createdAt: string, createdBy: string | null }[]
    }
}

export default function ShiftDetails({ shift, showLocation, showNote }: ShiftDetailsProps){
    const showAmount = useAmounts()
    const { totals, movements } = shift

    return(
        <FormCard>
            <FormHeader title={`Shift #${shift.id}`} description={shift.closedAt === null ? 'What should be in the drawer is shown after closing.' : 'A closed shift can\'t be opened again.'}>
                {shift.difference === null ? <Badge>Open</Badge> : <DifferenceBadge difference={shift.difference}/>}
            </FormHeader>
            <DetailList details={[
                { label: 'Cashier', text: shift.cashier },
                ...(showLocation ? [{ label: 'Location', text: shift.location }] : []),
                { label: 'Opened', text: <LocalTime value={shift.openedAt}/> },
                ...(shift.closedAt === null ? [{ label: 'Starting amount', text: showAmount(shift.startingAmount) }] : [
                    { label: 'Closed', text: <LocalTime value={shift.closedAt}/> },
                    { label: 'Closed by', text: shift.closedBy }
                ]),
                ...(showNote ? [{ label: 'Note', text: shift.note }] : [])
            ]}/>
            {totals && shift.expected !== null && shift.counted !== null && (
                <>
                    <Amounts rows={[
                        { label: 'Starting amount', text: showAmount(shift.startingAmount) },
                        { label: 'Cash sales', text: `+ ${showAmount(totals.cashSales)}` },
                        ...(Number(totals.cashInvoices) > 0 ? [{ label: 'Cash for invoices', text: `+ ${showAmount(totals.cashInvoices)}` }] : []),
                        { label: 'Cash refunds', text: `- ${showAmount(totals.cashRefunds)}` },
                        { label: 'Cash put in', text: `+ ${showAmount(totals.cashIn)}` },
                        { label: 'Cash taken out', text: `- ${showAmount(totals.cashOut)}` },
                        { label: 'Expected', text: showAmount(shift.expected), isTotal: true },
                        { label: 'Counted', text: showAmount(shift.counted), isTotal: true }
                    ]}/>
                    <div className='grid gap-3'>
                        <h2 className='text-sm font-medium'>Not in the drawer</h2>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Payment</TableHead>
                                    <TableHead className='text-right'>Sales and invoices</TableHead>
                                    <TableHead className='text-right'>Refunds</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {totals.others.map(({ key, name, sales, refunds }) => (
                                    <TableRow key={key}>
                                        <TableCell className='min-w-32 whitespace-normal wrap-anywhere'>{name}</TableCell>
                                        <TableCell className='text-right tabular-nums'>{showAmount(sales)}</TableCell>
                                        <TableCell className='text-right tabular-nums'>{showAmount(refunds)}</TableCell>
                                    </TableRow>
                                ))}
                                {totals.others.length === 0 && <TableEmptyRow colSpan={3}>Only cash was used.</TableEmptyRow>}
                            </TableBody>
                        </Table>
                        <p className='text-sm text-muted-foreground'>{totals.saleCount === 1 ? '1 sale' : `${totals.saleCount} sales`} in this shift, with every payment.</p>
                    </div>
                </>
            )}
            {movements.length > 0 && (
                <div className='grid gap-3'>
                    <h2 className='text-sm font-medium'>Cash in or out</h2>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Reason</TableHead>
                                <TableHead className='text-right'>Amount</TableHead>
                                <TableHead>Time</TableHead>
                                <TableHead>Added by</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {movements.map((movement, index) => (
                                <TableRow key={movement.id}>
                                    <TableIndexCell index={index}/>
                                    <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>{movement.reason}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(movement.amount)}</TableCell>
                                    <TableCell><LocalTime value={movement.createdAt}/></TableCell>
                                    <TableCell className='max-w-48 truncate text-muted-foreground'>{movement.createdBy}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}
        </FormCard>
    )
}

function Amounts({ rows }: { rows: { label: string, text: string, isTotal?: boolean }[] }){
    return(
        <dl className='grid gap-2 rounded-lg bg-muted/50 p-3 text-sm'>
            {rows.map(({ label, text, isTotal }) => (
                <div key={label} className={cn('flex items-baseline justify-between gap-4', isTotal && 'text-base font-medium')}>
                    <dt>{label}</dt>
                    <dd className='tabular-nums'>{text}</dd>
                </div>
            ))}
        </dl>
    )
}
