'use client'
import { Badge } from '@/components/ui/badge'
import { billStatus, billStatuses, isOverdue } from '@/app/lib/bill-options'
import { useToday } from '@/hooks/use-today'

export default function BillStatusBadge({ bill }: { bill: { amount: string, paid: string, dueDate: string } }){
    const today = useToday()
    const { label, variant } = billStatuses[billStatus(bill)]
    return(
        <span className='inline-flex gap-1'>
            <Badge variant={variant}>{label}</Badge>
            {isOverdue(bill, today) && <Badge variant='destructive'>Overdue</Badge>}
        </span>
    )
}
