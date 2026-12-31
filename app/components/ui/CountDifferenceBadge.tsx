import { Badge } from '@/components/ui/badge'
import { describeCount } from '@/app/lib/count-options'

// Like "2 missing"
export default function CountDifferenceBadge({ difference }: { difference: string }){
    const { text, variant } = describeCount(difference)
    return <Badge variant={variant} className='tabular-nums'>{text}</Badge>
}
