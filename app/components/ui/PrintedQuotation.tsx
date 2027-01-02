'use client'
import PrintedDocument from './PrintedDocument'
import { formatAmount } from '@/app/lib/amounts'
import type { PrintableQuotation } from '@/app/lib/quotation-options'
import { taxedTotals } from '@/app/lib/tax-options'

export default function PrintedQuotation({ quotation, onDone }: { quotation: PrintableQuotation, onDone: () => void }){
    return(
        <PrintedDocument
          name='Quotation'
          paper={quotation}
          dates={[{ label: 'Quotation date', date: quotation.date }, { label: 'Valid until', date: quotation.validUntil, isImportant: true }]}
          rows={taxedTotals(quotation).map(({ label, amount, isTotal }) => ({ label, isTotal, text: formatAmount(amount, quotation.currency) }))}
          onDone={onDone}
        />
    )
}
