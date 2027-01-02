'use client'
import { Badge } from '@/components/ui/badge'
import { quotationStatus, quotationStatuses } from '@/app/lib/quotation-options'
import { useToday } from '@/hooks/use-today'

export default function QuotationStatusBadge({ quotation }: { quotation: { invoiceId: number | null, validUntil: string } }){
    const { label, variant } = quotationStatuses[quotationStatus(quotation, useToday())]
    return <Badge variant={variant}>{label}</Badge>
}
