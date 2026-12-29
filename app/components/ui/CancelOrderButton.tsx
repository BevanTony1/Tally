'use client'
import DeleteDialog from './DeleteDialog'
import { changeOrderStatus } from '@/app/actions/purchases'

export default function CancelOrderButton({ orderId }: { orderId: number }){
    return(
        <DeleteDialog
          title='Cancel this purchase order?'
          description='Nothing more can be received from it. What arrived already stays in stock. This can&apos;t be undone.'
          label='Cancel order'
          pendingLabel='Cancelling...'
          cancelLabel='Keep order'
          onDelete={() => changeOrderStatus(orderId, 'cancelled')}
        />
    )
}
