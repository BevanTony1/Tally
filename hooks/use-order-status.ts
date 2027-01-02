import { useTransition } from 'react'
import { clearLists } from '@/hooks/use-list'

// Pending until the screen shows the new status
export function useOrderStatus(){
    const [isPending, startChanging] = useTransition()

    const changeStatus = (change: () => Promise<void>) => {
        startChanging(async () => {
            clearLists()
            await change()
        })
    }

    return { isPending, changeStatus }
}
