'use client'
import DeleteDialog from './DeleteDialog'
import { deleteLocation } from '@/app/actions/locations'

export default function DeleteLocationButton({ location, disabled }: { location: { id: number, name: string }, disabled?: boolean }){
    return(
        <DeleteDialog
          title='Delete this location?'
          description={<><span className='font-medium text-foreground'>{location.name}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteLocation(location.id)}
        />
    )
}
