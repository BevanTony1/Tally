import { Badge } from '@/components/ui/badge'
import { orderStatuses, type OrderStatus } from '@/app/lib/purchase-options'

export default function OrderStatusBadge({ status }: { status: OrderStatus }){
    return <Badge variant={orderStatuses[status].variant}>{orderStatuses[status].label}</Badge>
}
