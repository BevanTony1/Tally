'use client'
import { useState, useTransition, type FormEvent } from 'react'
import { RiUserAddLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import RecordPicker from './RecordPicker'
import { addPosCustomer } from '@/app/actions/customers'
import type { PosListData } from '@/app/lib/list-data'
import { listKeys, refreshList } from '@/hooks/use-list'

type PosCustomerProps = {
    customers: PosListData['customers']
    // The id of the picked customer, or null for a walk-in
    value: number | null
    onChange: (customerId: number | null) => void
    // The one that was picked is gone
    isDeleted: boolean
    canAdd: boolean
}

export default function PosCustomer({ customers, value, onChange, isDeleted, canAdd }: PosCustomerProps){
    return(
        <div className='grid gap-2'>
            <Label htmlFor='pos-customer'>Customer</Label>
            <div className='flex gap-2'>
                <div className='min-w-0 flex-1'>
                    <RecordPicker id='pos-customer' records={customers} getLabel={(customer) => customer.name} getDetail={(customer) => customer.phone} value={value === null ? '' : String(value)} onChange={(id) => onChange(id === '' ? null : Number(id))} placeholder='Walk-in' emptyMessage='No customers yet.'/>
                </div>
                {canAdd && <NewCustomer onAdded={onChange}/>}
            </div>
            {isDeleted && <p className='text-sm text-red-500'>The customer you picked was deleted.</p>}
        </div>
    )
}

function NewCustomer({ onAdded }: { onAdded: (customerId: number) => void }){
    const [isOpen, setIsOpen] = useState(false)
    const [name, setName] = useState('')
    const [phone, setPhone] = useState('')
    const [message, setMessage] = useState('')
    const [isPending, startAdding] = useTransition()

    const handleOpenChange = (open: boolean) => {
        // Closing now would hide whether it was added
        if(isPending) return
        setIsOpen(open)
        setName('')
        setPhone('')
        setMessage('')
    }

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault()
        startAdding(async () => {
            setMessage('')
            try {
                const result = await addPosCustomer({ name, phone })
                // The picker can only show customers that are in the list, so this one is added even when loading it again fails
                if(result.success) await refreshList<PosListData>(listKeys.pos, (data) => ({ ...data, customers: [...data.customers.filter((customer) => customer.id !== result.customer.id), result.customer] }))
                startAdding(() => {
                    if(result.success){
                        onAdded(result.customer.id)
                        setIsOpen(false)
                    } else {
                        setMessage(result.message)
                    }
                })
            } catch {
                startAdding(() => setMessage('No answer from the server. Search for the customer before trying again, they may already be added.'))
            }
        })
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' size='icon' variant='outline' aria-label='New customer'/>}><RiUserAddLine/></DialogTrigger>
            <DialogContent>
                <form onSubmit={handleSubmit} className='grid gap-6'>
                    <DialogHeader>
                        <DialogTitle>New customer</DialogTitle>
                        <DialogDescription>The rest can be filled in later on the Customers page.</DialogDescription>
                    </DialogHeader>
                    <div className='grid gap-4'>
                        <div className='grid gap-2'>
                            <Label htmlFor='pos-customer-name'>Name</Label>
                            <Input id='pos-customer-name' type='text' value={name} onChange={(event) => setName(event.target.value)} autoComplete='off' maxLength={255} required/>
                        </div>
                        <div className='grid gap-2'>
                            <Label htmlFor='pos-customer-phone'>Phone</Label>
                            <Input id='pos-customer-phone' type='tel' value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete='off' maxLength={50}/>
                        </div>
                        {message && <p role='alert' className='text-sm text-red-500'>{message}</p>}
                    </div>
                    <DialogFooter>
                        <Button type='submit' disabled={isPending || name.trim() === ''}>{isPending ? 'Adding...' : 'Add customer'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
