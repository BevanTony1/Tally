'use client'
import DeleteDialog from './DeleteDialog'
import { deleteCustomer } from '@/app/actions/customers'

export default function DeleteCustomerButton({ customer, disabled }: { customer: { id: number, name: string }, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this customer?'
          description={<><span className='font-medium text-foreground'>{customer.name}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteCustomer(customer.id)}
        />
    )
}
