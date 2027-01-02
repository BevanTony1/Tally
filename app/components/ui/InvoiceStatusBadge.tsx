'use client'
import { Badge } from '@/components/ui/badge'
import { isOverdue } from '@/app/lib/bill-options'
import { invoiceStatus, invoiceStatuses, toBillAmounts, type InvoiceAmounts } from '@/app/lib/invoice-options'
import { useToday } from '@/hooks/use-today'

export default function InvoiceStatusBadge({ invoice }: { invoice: InvoiceAmounts & { dueDate: string, isReturned: boolean } }){
    const today = useToday()
    const { label, variant } = invoiceStatuses[invoiceStatus(invoice)]
    return(
        <span className='inline-flex gap-1'>
            <Badge variant={variant}>{label}</Badge>
            {isOverdue({ ...toBillAmounts(invoice), dueDate: invoice.dueDate }, today) && <Badge variant='destructive'>Overdue</Badge>}
        </span>
    )
}
