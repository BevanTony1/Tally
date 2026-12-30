import { useTransition } from 'react'
import { changeOrderStatus } from '@/app/actions/purchases'
import type { OrderStatusChange } from '@/app/lib/purchase-options'
import { clearLists } from '@/hooks/use-list'

// Pending until the screen shows the new status
export function useOrderStatus(orderId: number | undefined){
    const [isPending, startChanging] = useTransition()

    const changeStatus = (status: OrderStatusChange) => {
        if(orderId === undefined) return
        startChanging(async () => {
            clearLists()
            await changeOrderStatus(orderId, status)
        })
    }

    return { isPending, changeStatus }
}
