'use client'
import { useState, useTransition, type FormEvent, type RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { holdSale } from '@/app/actions/held-sales'
import { maxHoldNote, type HoldRequest } from '@/app/lib/held-sale-options'
import { listKeys, refreshList } from '@/hooks/use-list'

type PosHoldProps = {
    // What is in the cart, or null when it can't be held
    cart: Omit<HoldRequest, 'key' | 'note'> | null
    onHeld: () => void
    searchRef: RefObject<HTMLInputElement | null>
}

// Sets the cart aside, to help someone else first
export default function PosHold({ cart, onHeld, searchRef }: PosHoldProps){
    const [isOpen, setIsOpen] = useState(false)
    const [note, setNote] = useState('')
    const [message, setMessage] = useState('')
    // Another one each time it opens
    const [key, setKey] = useState('')
    // Sent, but the answer never came. It may be held, so this stays open with the same one until that is known. Otherwise it could be held and sold.
    const [unanswered, setUnanswered] = useState<HoldRequest | null>(null)
    const [isPending, startHolding] = useTransition()

    const handleOpenChange = (open: boolean) => {
        if(isPending || unanswered) return
        setIsOpen(open)
        if(!open) return
        setKey(crypto.randomUUID())
        setNote('')
        setMessage('')
    }

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault()
        const request = unanswered ?? (cart && { ...cart, key, note })
        if(!request) return
        startHolding(async () => {
            setMessage('')
            try {
                const result = await holdSale(request)
                // Also after a refusal, because then something changed
                await refreshList(listKeys.pos)
                startHolding(() => {
                    setUnanswered(null)
                    if(result.success){
                        setIsOpen(false)
                        onHeld()
                    } else {
                        setMessage(result.message)
                    }
                })
            } catch {
                startHolding(() => {
                    setUnanswered(request)
                    setMessage('No answer from the server, so this may already be on hold. Try again to find out, it won\'t be held twice.')
                })
            }
        })
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' size='sm' variant='outline' disabled={!cart}/>}>Hold</DialogTrigger>
            {/* Back to the search, ready for the next customer */}
            <DialogContent showCloseButton={!unanswered} finalFocus={searchRef}>
                <form onSubmit={handleSubmit} className='grid gap-6'>
                    <DialogHeader>
                        <DialogTitle>Hold this sale</DialogTitle>
                        <DialogDescription>Sets the cart aside, so you can help someone else first. The items stay for sale meanwhile.</DialogDescription>
                    </DialogHeader>
                    <div className='grid gap-2'>
                        <Label htmlFor='pos-hold-note'>Note</Label>
                        <Input id='pos-hold-note' type='text' value={note} onChange={(event) => setNote(event.target.value)} placeholder='Like: blue jacket' autoComplete='off' maxLength={maxHoldNote} readOnly={isPending || unanswered !== null}/>
                        <p className='text-sm text-muted-foreground'>To recognize whose it is. You can leave it empty.</p>
                    </div>
                    {message && <p role='alert' className='text-sm text-red-500'>{message}</p>}
                    <DialogFooter>
                        <Button type='submit' disabled={isPending || (!cart && !unanswered)}>{isPending ? 'Holding...' : unanswered ? 'Try again' : 'Hold sale'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
