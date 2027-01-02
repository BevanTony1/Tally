'use client'
import PrintedDocument from './PrintedDocument'
import { formatAmount, toCents } from '@/app/lib/amounts'
import { billLeft } from '@/app/lib/bill-options'
import { toBillAmounts, type PrintableInvoice } from '@/app/lib/invoice-options'
import { taxedTotals } from '@/app/lib/tax-options'

export default function PrintedInvoice({ invoice, onDone }: { invoice: PrintableInvoice, onDone: () => void }){
    const showAmount = (amount: string) => formatAmount(amount, invoice.currency)
    const amounts = toBillAmounts(invoice)
    const hasReturns = toCents(invoice.returned) !== BigInt(0)
    const hasPaid = toCents(amounts.paid) !== BigInt(0)
    const rows = [
        ...taxedTotals(invoice).map(({ label, amount, isTotal }) => ({ label, isTotal, text: showAmount(amount) })),
        ...(hasReturns ? [{ label: 'Returned', text: `- ${showAmount(invoice.returned)}` }] : []),
        // Without what was given back
        ...(hasPaid ? [{ label: 'Paid', text: `- ${showAmount(amounts.paid)}` }] : []),
        ...(hasReturns || hasPaid ? [{ label: 'Left to pay', text: showAmount(billLeft(amounts)), isTotal: true }] : [])
    ]

    return(
        <PrintedDocument
          name='Invoice'
          paper={invoice}
          dates={[{ label: 'Invoice date', date: invoice.date }, { label: 'Due date', date: invoice.dueDate, isImportant: true }]}
          location={invoice.location}
          rows={rows}
          onDone={onDone}
        />
    )
}
