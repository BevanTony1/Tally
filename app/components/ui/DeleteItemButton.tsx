'use client'
import DeleteDialog from './DeleteDialog'
import { deleteItem } from '@/app/actions/items'

export default function DeleteItemButton({ item, disabled }: { item: { id: number, name: string }, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this item?'
          description={<><span className='font-medium text-foreground'>{item.name}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteItem(item.id)}
        />
    )
}
