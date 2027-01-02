'use client'
import { useState, useTransition, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import AmountField from './AmountField'
import CashFields from './CashFields'
import { openShift, saveCashMovement, type CashFormState, type CashValues, type ShiftFormState } from '@/app/actions/shifts'
import { formatDateTime } from '@/app/lib/date-time'
import type { PosListData } from '@/app/lib/list-data'
import type { LocationOption } from '@/app/lib/location-options'
import { shiftRoute } from '@/app/lib/shift-options'
import { listKeys, refreshList } from '@/hooks/use-list'

type PosShiftProps = {
    // The open one of the cashier
    shift: PosListData['shift']
    // Whether selling needs one
    isNeeded: boolean
    // Whether their role can open and close shifts
    canUse: boolean
    // Where they sell, once that is chosen
    location: LocationOption | undefined
    showLocation: boolean
    hasCart: boolean
}

// The line above the Point of Sale about the shift. Without JavaScript the POS doesn't work either, so these are no forms with an action.
export default function PosShift({ shift, isNeeded, canUse, location, showLocation, hasCart }: PosShiftProps){
    if(!shift && !canUse) return isNeeded && <Bar text='Selling needs an open shift, but your role can&apos;t open one. An administrator can change your role.'/>
    if(!shift){
        return(
            <Bar text={isNeeded ? 'Open a shift to start selling.' : 'No shift is open, so cash isn\'t counted for a drawer.'}>
                <OpenShiftDialog location={location}/>
            </Bar>
        )
    }
    return(
        <Bar text={<><span className='font-medium text-foreground'>Shift #{shift.id}</span>{showLocation && location ? ` at ${location.name}` : ''}, opened {formatDateTime(shift.openedAt)}</>}>
            {canUse && (
                <>
                    <CashDialog shiftId={shift.id}/>
                    {/* It is another page, and the cart doesn't come along */}
                    {hasCart ? <Button type='button' size='sm' variant='outline' disabled title='Finish, hold or clear the sale first'>Close shift</Button>
                        : <Button size='sm' variant='outline' nativeButton={false} render={<Link href={`${shiftRoute}/${shift.id}`}/>}>Close shift</Button>}
                </>
            )}
        </Bar>
    )
}

function Bar({ text, children }: { text: ReactNode, children?: ReactNode }){
    return(
        <section aria-label='Shift' className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
            <p className='min-w-0 text-sm wrap-anywhere text-muted-foreground'>{text}</p>
            {children && <div className='flex flex-wrap gap-2'>{children}</div>}
        </section>
    )
}

const unansweredMessage = 'No answer from the server. Try again, it won\'t be saved twice.'

// Saves without leaving the cart. After a problem the POS loads again too, because then something changed.
function useSaving<State extends { success?: boolean, message?: string }>(onSaved: () => void){
    const [result, setResult] = useState<Partial<State> | null>(null)
    // It can be saved then, so the form has to stay the same until there is an answer
    const [isUnanswered, setIsUnanswered] = useState(false)
    const [isPending, startSaving] = useTransition()
    const save = (event: FormEvent<HTMLFormElement>, action: (formData: FormData) => Promise<State | null>) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        startSaving(async () => {
            try {
                const saved = await action(formData)
                if(saved?.success || saved?.message) await refreshList(listKeys.pos)
                startSaving(() => {
                    setResult(saved)
                    // Something that is filled in wrong doesn't tell whether the first try was saved
                    if(saved?.success || saved?.message) setIsUnanswered(false)
                    if(saved?.success) onSaved()
                })
            } catch {
                startSaving(() => {
                    setResult({ message: unansweredMessage } as Partial<State>)
                    setIsUnanswered(true)
                })
            }
        })
    }
    return { result, isPending, isUnanswered, save, clear: () => setResult(null) }
}

function OpenShiftDialog({ location }: { location: LocationOption | undefined }){
    const [isOpen, setIsOpen] = useState(false)
    // Another one for each shift, so trying again after losing the connection can't open two
    const [shiftKey, setShiftKey] = useState('')
    const [startingAmount, setStartingAmount] = useState('')
    const { result, isPending, isUnanswered, save, clear } = useSaving<NonNullable<ShiftFormState>>(() => setIsOpen(false))

    const handleOpenChange = (open: boolean) => {
        // Closing now would hide whether it was saved
        if(isPending) return
        setIsOpen(open)
        // Without an answer it goes on with the same one
        if(!open || isUnanswered) return
        setShiftKey(crypto.randomUUID())
        setStartingAmount('')
        clear()
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' size='sm' variant='outline' disabled={!location}/>}>Open shift</DialogTrigger>
            <DialogContent>
                <form onSubmit={(event) => save(event, (formData) => openShift(true, null, formData))} className='grid gap-6'>
                    <input type='hidden' name='shiftKey' value={shiftKey}/>
                    <input type='hidden' name='locationId' value={location?.id ?? ''}/>
                    <DialogHeader>
                        <DialogTitle>Open shift</DialogTitle>
                        <DialogDescription>Your sales count for it until you close it.</DialogDescription>
                    </DialogHeader>
                    <AmountField id='pos-shift-starting' name='startingAmount' label='Starting amount' value={startingAmount} onChange={setStartingAmount} error={result?.errors?.startingAmount}>
                        <p className='text-sm text-muted-foreground'>The cash that is in the drawer now.</p>
                    </AmountField>
                    {result?.message && <p role='alert' className='text-sm text-red-500'>{result.message}</p>}
                    <DialogFooter>
                        <Button type='submit' disabled={isPending}>{isPending ? 'Opening...' : 'Open shift'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}

const emptyCash: CashValues = { movementKey: '', direction: 'out', amount: '', reason: '' }

function CashDialog({ shiftId }: { shiftId: number }){
    const [isOpen, setIsOpen] = useState(false)
    const [value, setValue] = useState(emptyCash)
    // The shift it was opened for, because another one can start in the meantime
    const [formShiftId, setFormShiftId] = useState(shiftId)
    const { result, isPending, isUnanswered, save, clear } = useSaving<NonNullable<CashFormState>>(() => setIsOpen(false))

    const handleOpenChange = (open: boolean) => {
        // Closing now would hide whether it was saved
        if(isPending) return
        setIsOpen(open)
        // Without an answer it goes on with the same one, so trying again can't count twice
        if(!open || isUnanswered) return
        setFormShiftId(shiftId)
        setValue({ ...emptyCash, movementKey: crypto.randomUUID() })
        clear()
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' size='sm' variant='outline'/>}>Cash in or out</DialogTrigger>
            <DialogContent>
                <form onSubmit={(event) => save(event, (formData) => saveCashMovement(formShiftId, null, formData))} className='grid gap-6'>
                    <DialogHeader>
                        <DialogTitle>Cash in or out</DialogTitle>
                        <DialogDescription>For something other than a sale or a refund. It can&apos;t be changed later.</DialogDescription>
                    </DialogHeader>
                    <CashFields value={value} onChange={(changes) => setValue((value) => ({ ...value, ...changes }))} errors={result?.errors}/>
                    {result?.message && <p role='alert' className='text-sm text-red-500'>{result.message}</p>}
                    <DialogFooter>
                        <Button type='submit' disabled={isPending}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
