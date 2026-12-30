'use client'
import { Button } from '@/components/ui/button'
import type { OrderStatusChange } from '@/app/lib/purchase-options'
import { useOrderStatus } from '@/hooks/use-order-status'

type OrderStatusButtonProps = {
    orderId: number
    status: OrderStatusChange
    label: string
}

export default function OrderStatusButton({ orderId, status, label }: OrderStatusButtonProps){
    const { isPending, changeStatus } = useOrderStatus(orderId)

    return <Button type='button' variant='outline' disabled={isPending} onClick={() => changeStatus(status)}>{label}</Button>
}
