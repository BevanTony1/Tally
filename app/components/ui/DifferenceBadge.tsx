'use client'
import { Badge } from '@/components/ui/badge'
import { useAmounts } from './CurrencyProvider'
import { describeDifference } from '@/app/lib/shift-options'

// Like "₱20.00 short"
export default function DifferenceBadge({ difference }: { difference: string }){
    const { text, variant } = describeDifference(difference, useAmounts())
    return <Badge variant={variant} className='tabular-nums'>{text}</Badge>
}
