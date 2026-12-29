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
import { clearLists } from '@/hooks/use-list'

type DeleteDialogProps = {
    title: string
    description: ReactNode
    disabled?: boolean
    // Deletes it, and usually redirects to another screen
    onDelete: () => Promise<void>
}

// A delete button that asks for confirmation first
export default function DeleteDialog({ title, description, disabled, onDelete }: DeleteDialogProps){
    const [open, setOpen] = useState(false)
    const [isDeleting, startDeleting] = useTransition()

    const handleDelete = () => {
        startDeleting(async () => {
            clearLists()
            await onDelete()
            startDeleting(() => setOpen(false))
        })
    }

    return(
        // Stays open while deleting, so nothing else can be changed or saved meanwhile
        <AlertDialog open={open} onOpenChange={(nextOpen) => { if(!isDeleting) setOpen(nextOpen) }}>
            <AlertDialogTrigger render={<Button variant='destructive' disabled={disabled}/>}>Delete</AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogMedia className='bg-destructive/10 text-destructive dark:bg-destructive/20'>
                        <RiDeleteBinLine/>
                    </AlertDialogMedia>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription className='wrap-anywhere'>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                    <AlertDialogAction variant='destructive' onClick={handleDelete} disabled={isDeleting}>{isDeleting ? 'Deleting...' : 'Delete'}</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
