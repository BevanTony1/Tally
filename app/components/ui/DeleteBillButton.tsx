'use client'
import DeleteDialog from './DeleteDialog'
import { deleteBill } from '@/app/actions/bills'

export default function DeleteBillButton({ bill, disabled }: { bill: { id: number, supplier: string }, disabled?: boolean }){
    return(
        <DeleteDialog
          title={`Delete bill #${bill.id}?`}
          description={<>The bill of <span className='font-medium text-foreground'>{bill.supplier}</span> will be deleted, and its deliveries have no bill again. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteBill(bill.id)}
        />
    )
}
