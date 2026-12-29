'use client'
import DeleteDialog from './DeleteDialog'
import { deleteSupplier } from '@/app/actions/suppliers'

export default function DeleteSupplierButton({ supplier, disabled }: { supplier: { id: number, name: string }, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this supplier?'
          description={<><span className='font-medium text-foreground'>{supplier.name}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteSupplier(supplier.id)}
        />
    )
}
