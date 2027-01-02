'use client'
import DeleteDialog from './DeleteDialog'
import { deletePaymentMethod } from '@/app/actions/payment-methods'

export default function DeletePaymentMethodButton({ method, disabled }: { method: { id: number, name: string }, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this payment method?'
          description={<><span className='font-medium text-foreground'>{method.name}</span> will be deleted. This can&apos;t be undone. One that was used can only be switched off.</>}
          disabled={disabled}
          onDelete={() => deletePaymentMethod(method.id)}
        />
    )
}
