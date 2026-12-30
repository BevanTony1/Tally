'use client'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { formatCents, lineCents, toCents } from '@/app/lib/amounts'
import { units, type Unit } from '@/app/lib/item-options'
import { paymentMethods, type PaymentMethod } from '@/app/lib/sale-options'
import { taxLabel, type TaxMode } from '@/app/lib/tax-options'

type SaleDetailsProps = {
    // Left out when there is only one
    showLocation: boolean
    sale: {
        id: number, date: string, total: string, taxMode: TaxMode, taxName: string, taxRate: string, taxAmount: string
        paymentMethod: PaymentMethod, received: string, customer: string | null, location: string, createdBy: string | null
        lines: { id: number, name: string, unit: Unit, price: string, quantity: string }[]
    }
}

export default function SaleDetails({ sale, showLocation }: SaleDetailsProps){
    const showAmount = useAmounts()
    const total = toCents(sale.total)!
    const tax = taxLabel({ name: sale.taxName, rate: sale.taxRate })
    const amounts = [
        ...(sale.taxMode === 'added' ? [{ label: 'Subtotal', amount: formatCents(total - toCents(sale.taxAmount)!) }, { label: tax, amount: sale.taxAmount }] : []),
        { label: 'Total', amount: sale.total },
        ...(sale.taxMode === 'included' ? [{ label: `Includes ${tax}`, amount: sale.taxAmount }] : [])
    ]

    return(
        <FormCard>
            <FormHeader title={`Sale #${sale.id}`} description='What was sold can&apos;t be changed.'>{null}</FormHeader>
            <DetailList details={[
                { label: 'Date', text: sale.date },
                ...(showLocation ? [{ label: 'Location', text: sale.location }] : []),
                { label: 'Customer', text: sale.customer },
                { label: 'Cashier', text: sale.createdBy },
                { label: 'Payment', text: paymentMethods[sale.paymentMethod].label },
                ...(sale.paymentMethod === 'cash' ? [
                    { label: 'Received', text: showAmount(sale.received) },
                    { label: 'Change', text: showAmount(formatCents(toCents(sale.received)! - total)) }
                ] : [])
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
                    {sale.lines.map((line, index) => (
                        <TableRow key={line.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.name}</TableCell>
                            <TableCell>{units[line.unit].label}</TableCell>
                            <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(line.price)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(formatCents(lineCents(line.quantity, line.price)!))}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                <TableFooter>
                    {amounts.map(({ label, amount }) => (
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
