'use client'
import { useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { changeOrderStatus } from '@/app/actions/purchases'
import type { OrderStatusChange } from '@/app/lib/purchase-options'
import { clearLists } from '@/hooks/use-list'

type OrderStatusButtonProps = {
    orderId: number
    status: OrderStatusChange
    label: string
    disabled?: boolean
}

export default function OrderStatusButton({ orderId, status, label, disabled }: OrderStatusButtonProps){
    const [isPending, startChanging] = useTransition()

    const handleClick = () => {
        startChanging(async () => {
            clearLists()
            await changeOrderStatus(orderId, status)
        })
    }

    return <Button type='button' variant='outline' disabled={disabled || isPending} onClick={handleClick}>{label}</Button>
}
