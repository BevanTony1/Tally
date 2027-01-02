'use client'
import DeleteDialog from './DeleteDialog'
import { deleteQuotation } from '@/app/actions/quotations'

// Only for those without an invoice, the others can't be deleted
export default function DeleteQuotationButton({ quotationId, disabled }: { quotationId: number, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this quotation?'
          description={<>Quotation <span className='font-medium text-foreground'>#{quotationId}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteQuotation(quotationId)}
        />
    )
}
