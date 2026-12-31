'use client'
import DeleteDialog from './DeleteDialog'
import { deleteCount } from '@/app/actions/counts'
import { listKeys, refreshList } from '@/hooks/use-list'

// Only for open ones, a finished count is history
export default function DeleteCountButton({ countId, disabled }: { countId: number, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this stock count?'
          description={<>Everything filled in for stock count <span className='font-medium text-foreground'>#{countId}</span> will be lost. The stock doesn&apos;t change. This can&apos;t be undone.</>}
          disabled={disabled}
          keepList={listKeys.count(countId)}
          onDelete={async () => {
              await deleteCount(countId)
              // Only gets here when it wasn't deleted, for example because someone just finished it
              await refreshList(listKeys.count(countId))
          }}
        />
    )
}
