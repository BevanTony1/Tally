'use client'
import DeleteDialog from './DeleteDialog'
import { deleteOrder } from '@/app/actions/purchases'

type DeleteOrderButtonProps = {
    orderId: number
    disabled?: boolean
}

// Only for drafts, the others can't be deleted
export default function DeleteOrderButton({ orderId, disabled }: DeleteOrderButtonProps){
    return(
        <DeleteDialog
          title='Delete this purchase order?'
          description={<>Purchase order <span className='font-medium text-foreground'>#{orderId}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteOrder(orderId)}
        />
    )
}
