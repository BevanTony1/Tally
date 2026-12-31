'use client'
import { useState, useTransition, type ReactNode } from 'react'
import { RiDeleteBinLine } from '@remixicon/react'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
    AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { clearLists, clearOtherLists } from '@/hooks/use-list'

type DeleteDialogProps = {
    title: string
    description: ReactNode
    disabled?: boolean
    // For something else than deleting that can't be undone either
    label?: string
    pendingLabel?: string
    cancelLabel?: string
    // A list this dialog is inside of. Clearing that one would take the dialog off the screen.
    keepList?: string
    // Deletes it, and usually redirects to another screen
    onDelete: () => Promise<void>
}

// A delete button that asks for confirmation first
export default function DeleteDialog({ title, description, disabled, label = 'Delete', pendingLabel = 'Deleting...', cancelLabel = 'Cancel', keepList, onDelete }: DeleteDialogProps){
    const [open, setOpen] = useState(false)
    const [isDeleting, startDeleting] = useTransition()

    const handleDelete = () => {
        startDeleting(async () => {
            if(keepList) clearOtherLists(keepList)
            else clearLists()
            await onDelete()
            startDeleting(() => setOpen(false))
        })
    }

    return(
        // Stays open while deleting, so nothing else can be changed or saved meanwhile
        <AlertDialog open={open} onOpenChange={(nextOpen) => { if(!isDeleting) setOpen(nextOpen) }}>
            <AlertDialogTrigger render={<Button variant='destructive' disabled={disabled}/>}>{label}</AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogMedia className='bg-destructive/10 text-destructive dark:bg-destructive/20'>
                        <RiDeleteBinLine/>
                    </AlertDialogMedia>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription className='wrap-anywhere'>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeleting}>{cancelLabel}</AlertDialogCancel>
                    <AlertDialogAction variant='destructive' onClick={handleDelete} disabled={isDeleting}>{isDeleting ? pendingLabel : label}</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
