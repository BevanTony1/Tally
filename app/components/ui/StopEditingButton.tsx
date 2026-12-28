'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

// What Escape closes or cancels by itself: open popups, and a section or page being dragged or resized
const usesEscape = '[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [aria-roledescription=sortable][aria-pressed=true], [data-snap-outline]'

type StopEditingButtonProps = {
    // Where to go
    href: string
    isChanged: boolean
    disabled?: boolean
    // Puts back what was saved
    onDiscard: () => void
}

// Leaves an edit screen, with Escape too. Asks first when there are unsaved changes.
export default function StopEditingButton({ href, isChanged, disabled, onDiscard }: StopEditingButtonProps){
    const router = useRouter()
    const buttonRef = useRef<HTMLButtonElement>(null)
    const [isAsking, setIsAsking] = useState(false)

    const stopEditing = useCallback(() => {
        if(isChanged) setIsAsking(true)
        else router.push(href)
    }, [isChanged, router, href])

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if(event.key !== 'Escape' || event.repeat || event.isComposing || disabled) return
            // Some popups stay in the page after they close, but hidden
            if([...document.querySelectorAll(usesEscape)].some((element) => element.checkVisibility())) return
            // In a text input it only leaves the input. Inputs outside the form handle it themselves.
            if(event.target instanceof HTMLElement && event.target.matches('input, textarea')){
                if(buttonRef.current?.form?.contains(event.target)) event.target.blur()
                return
            }
            // Otherwise the same key press closes the dialog that it opens
            event.stopPropagation()
            stopEditing()
        }
        // Before anything else handles it, because a popup that just closed can't be found anymore
        window.addEventListener('keydown', handleKeyDown, { capture: true })
        return () => window.removeEventListener('keydown', handleKeyDown, { capture: true })
    }, [disabled, stopEditing])

    const handleDiscard = () => {
        setIsAsking(false)
        onDiscard()
        router.push(href)
    }

    return(
        <>
            <Tooltip>
                <TooltipTrigger delay={300} render={<Button ref={buttonRef} variant='outline' onClick={stopEditing} disabled={disabled} aria-keyshortcuts='Escape'/>}>Cancel</TooltipTrigger>
                <TooltipContent side='bottom'>Stop editing <Kbd>Esc</Kbd></TooltipContent>
            </Tooltip>
            <AlertDialog open={isAsking} onOpenChange={setIsAsking}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Discard changes?</AlertDialogTitle>
                        <AlertDialogDescription>Your changes haven&apos;t been saved.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep editing</AlertDialogCancel>
                        <AlertDialogAction variant='destructive' onClick={handleDiscard}>Discard</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}
