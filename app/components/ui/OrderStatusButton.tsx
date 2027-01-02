'use client'
import { Button } from '@/components/ui/button'
import { useOrderStatus } from '@/hooks/use-order-status'

type OrderStatusButtonProps = {
    label: string
    variant?: 'default' | 'outline'
    onChange: () => Promise<void>
}

export default function OrderStatusButton({ label, variant = 'outline', onChange }: OrderStatusButtonProps){
    const { isPending, changeStatus } = useOrderStatus()

    return <Button type='button' variant={variant} disabled={isPending} onClick={() => changeStatus(onChange)}>{label}</Button>
}
