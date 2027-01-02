'use client'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { rejectOrder } from '@/app/actions/purchases'
import { maxReasonLength } from '@/app/lib/purchase-options'
import { useOrderStatus } from '@/hooks/use-order-status'

export default function RejectOrderButton({ orderId, submittedAt }: { orderId: number, submittedAt: string }){
    const [isOpen, setIsOpen] = useState(false)
    const [reason, setReason] = useState('')
    const { isPending, changeStatus } = useOrderStatus()

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault()
        // The order is a draft after this, so this button and its dialog go away
        changeStatus(() => rejectOrder(orderId, submittedAt, reason))
    }

    return(
        // Stays open while rejecting, so the reason is still there when it fails
        <Dialog open={isOpen} onOpenChange={(open) => { if(!isPending) setIsOpen(open) }}>
            <DialogTrigger render={<Button type='button' variant='destructive'/>}>Reject</DialogTrigger>
            <DialogContent>
                <form onSubmit={handleSubmit} className='grid gap-6'>
                    <DialogHeader>
                        <DialogTitle>Reject this purchase order?</DialogTitle>
                        <DialogDescription>It becomes a draft again, so it can be changed and sent again.</DialogDescription>
                    </DialogHeader>
                    <div className='grid gap-2'>
                        <Label htmlFor='reject-reason'>Reason</Label>
                        <Textarea id='reject-reason' value={reason} onChange={(event) => setReason(event.target.value)} placeholder='What has to change' maxLength={maxReasonLength} rows={3} readOnly={isPending} required/>
                        <p className='text-sm text-muted-foreground'>Shown on the draft.</p>
                    </div>
                    <DialogFooter>
                        <Button type='submit' variant='destructive' disabled={isPending || reason.trim() === ''}>{isPending ? 'Rejecting...' : 'Reject order'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
