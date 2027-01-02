'use client'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useAmounts } from './CurrencyProvider'
import DeleteDialog from './DeleteDialog'
import LocalTime from './LocalTime'
import type { PosItem } from './PosItems'
import { deleteHeldSale, resumeHeldSale } from '@/app/actions/held-sales'
import { formatCents, lineCents } from '@/app/lib/amounts'
import type { HeldSale } from '@/app/lib/held-sale-options'
import { unitWord } from '@/app/lib/item-options'
import type { PosListData } from '@/app/lib/list-data'
import { addTax } from '@/app/lib/tax-options'
import { getSellUnits } from '@/app/lib/unit-options'
import { listKeys, refreshList } from '@/hooks/use-list'

type PosHeldSalesProps = {
    // The ones of this location, the oldest first
    sales: HeldSale[]
    locationId: number
    items: PosItem[]
    customers: PosListData['customers']
    tax: PosListData['tax']
    hasCart: boolean
    disabled: boolean
    // With its items as they were when Resume was pressed, because one can be deleted before the answer is there
    onResume: (sale: HeldSale, items: PosItem[]) => void
}

// The carts that were set aside. Shows nothing when there are none.
export default function PosHeldSales({ sales, locationId, items, customers, tax, hasCart, disabled, onResume }: PosHeldSalesProps){
    const showAmount = useAmounts()
    const [isOpen, setIsOpen] = useState(false)
    const [message, setMessage] = useState('')
    // Sent, but the answer never came. It can be off the list already, so it is kept here until that is known.
    const [unanswered, setUnanswered] = useState<{ sale: HeldSale, items: PosItem[], key: string, locationId: number } | null>(null)
    const [isPending, startResuming] = useTransition()
    const shown = unanswered ? [unanswered.sale] : sales
    if(shown.length === 0 && !isOpen) return null

    const handleOpenChange = (open: boolean) => {
        // Closing now would hide whether it was resumed, and the cart could be lost
        if(isPending || unanswered) return
        setIsOpen(open)
        setMessage('')
        // Another counter can have held or resumed one
        if(open) void refreshList(listKeys.pos)
    }

    const handleResume = (sale: HeldSale) => {
        const request = unanswered ?? { sale, items: items.filter((item) => sale.lines.some((line) => line.itemId === item.id)), key: crypto.randomUUID(), locationId }
        startResuming(async () => {
            setMessage('')
            try {
                const result = await resumeHeldSale(request.sale.id, request.key, request.locationId)
                await refreshList(listKeys.pos)
                startResuming(() => {
                    setUnanswered(null)
                    if(result.success){
                        setIsOpen(false)
                        onResume(request.sale, request.items)
                    } else {
                        setMessage(result.message)
                    }
                })
            } catch {
                startResuming(() => {
                    setUnanswered(request)
                    setMessage('No answer from the server. Try again before you reload the page, or this sale can be lost.')
                })
            }
        })
    }

    const handleDelete = async (sale: HeldSale) => {
        setMessage('')
        try {
            const result = await deleteHeldSale(sale.id, crypto.randomUUID(), locationId)
            if(!result.success) setMessage(result.message)
            await refreshList(listKeys.pos)
        } catch {
            setMessage('No answer from the server. Check whether the sale is still here, and try again.')
        }
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' variant='outline' disabled={disabled}/>}>Held sales ({shown.length})</DialogTrigger>
            <DialogContent showCloseButton={!unanswered}>
                <DialogHeader>
                    <DialogTitle>Held sales</DialogTitle>
                    <DialogDescription>{hasCart ? 'Hold or clear the current sale first. Then you can resume one of these.' : 'With the prices of today. The stock is checked again after resuming.'}</DialogDescription>
                </DialogHeader>
                {message && <p role='alert' className='text-sm text-red-500'>{message}</p>}
                {shown.length === 0 ? <p className='py-6 text-center text-sm text-muted-foreground'>No sales on hold.</p> : (
                    // The padding leaves room for the focus ring of the buttons
                    <ul className='-m-1 grid max-h-[60vh] gap-4 overflow-y-auto p-1'>
                        {shown.map((sale) => {
                            const customer = customers.find((customer) => customer.id === sale.customerId)
                            const lines = sale.lines.map((line) => {
                                const item = (unanswered?.items ?? items).find((item) => item.id === line.itemId)
                                return { ...line, item, option: item && getSellUnits(item).find((option) => option.unit === line.unit) }
                            })
                            const title = [sale.note, customer?.name].filter(Boolean).join(', ') || 'Walk-in'
                            const subtotal = lines.reduce((sum, { option, quantity }) => sum + (lineCents(quantity, option?.price ?? '') ?? BigInt(0)), BigInt(0))
                            return(
                                <li key={sale.id} className='grid gap-2 border-b pb-4 last:border-b-0 last:pb-0'>
                                    <div className='flex items-start justify-between gap-4'>
                                        <span className='min-w-0 font-medium wrap-anywhere'>{title}</span>
                                        {/* The cart tells what is wrong with an item that can't be sold anymore */}
                                        {lines.every((line) => line.option) && <span className='tabular-nums'>{showAmount(formatCents(addTax(subtotal, tax).total))}</span>}
                                    </div>
                                    <p className='text-sm wrap-anywhere'>{lines.map(({ item, unit, quantity }) => `${quantity} ${item && unit !== item.unit ? `${unitWord(unit)} ` : ''}× ${item?.name ?? 'Unknown item'}`).join(', ')}</p>
                                    <p className='text-xs text-muted-foreground'><LocalTime value={sale.heldAt}/>{sale.heldBy && ` by ${sale.heldBy}`}</p>
                                    {/* Resume is first for the keyboard, so opening the list doesn't start on Delete */}
                                    <div className='flex flex-row-reverse flex-wrap gap-2'>
                                        <Button type='button' disabled={isPending || hasCart || lines.some((line) => !line.item)} onClick={() => handleResume(sale)}>{isPending ? 'Resuming...' : unanswered ? 'Try again' : 'Resume'}</Button>
                                        <DeleteDialog
                                          title='Delete this held sale?'
                                          description={<>The cart of <span className='font-medium text-foreground'>{title}</span> will be lost. Nothing was sold, so the stock doesn&apos;t change. This can&apos;t be undone.</>}
                                          disabled={isPending || unanswered !== null}
                                          keepList={listKeys.pos}
                                          onDelete={() => handleDelete(sale)}
                                        />
                                    </div>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </DialogContent>
        </Dialog>
    )
}
