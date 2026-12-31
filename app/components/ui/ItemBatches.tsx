'use client'
import { useState, useTransition, type FormEvent } from 'react'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { correctBatchCost } from '@/app/actions/items'
import { formatCents, lineCents } from '@/app/lib/amounts'
import type { ItemBatch } from '@/app/lib/item-options'
import { stockEntryTypes } from '@/app/lib/stock-options'
import { clearLists } from '@/hooks/use-list'

// What the stock of an item cost, by what came in at one time. Only for those who can see costs.
export default function ItemBatches({ batches, canEdit }: { batches: ItemBatch[], canEdit: boolean }){
    const showAmount = useAmounts()
    const showValue = ({ left, cost }: ItemBatch) => {
        const cents = cost === null ? null : lineCents(left, cost)
        return cents === null ? '-' : showAmount(formatCents(cents))
    }

    return(
        <FormCard>
            <FormHeader level={2} title='Cost of the stock' description='What came in first goes out first. The cost of a purchase order can&apos;t be changed.'>{null}</FormHeader>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Came in</TableHead>
                        <TableHead>From</TableHead>
                        <TableHead className='text-right'>Left</TableHead>
                        <TableHead className='text-right'>Cost per unit</TableHead>
                        <TableHead className='text-right'>Value</TableHead>
                        {canEdit && <TableHead className='w-12'><span className='sr-only'>Correct the cost</span></TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {batches.map((batch, index) => (
                        <TableRow key={batch.id}>
                            <TableIndexCell index={index}/>
                            <TableCell>{batch.date}</TableCell>
                            <TableCell className='min-w-40 whitespace-normal wrap-anywhere'>
                                {stockEntryTypes[batch.type].label}
                                <span className='block text-xs text-muted-foreground'>{batch.reason}</span>
                            </TableCell>
                            <TableCell className='text-right tabular-nums'>{batch.left}</TableCell>
                            <TableCell className='text-right tabular-nums'>{batch.cost === null ? '-' : showAmount(batch.cost)}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showValue(batch)}</TableCell>
                            {canEdit && <TableCell>{batch.type !== 'receipt' && <CorrectCostDialog batch={batch}/>}</TableCell>}
                        </TableRow>
                    ))}
                    {batches.length === 0 && <TableEmptyRow colSpan={canEdit ? 7 : 6}>Nothing in stock.</TableEmptyRow>}
                </TableBody>
            </Table>
        </FormCard>
    )
}

// Needs JavaScript, like every dialog
function CorrectCostDialog({ batch }: { batch: ItemBatch }){
    const [isOpen, setIsOpen] = useState(false)
    const [cost, setCost] = useState('')
    const [message, setMessage] = useState<string>()
    const [isPending, startSaving] = useTransition()
    const inputId = `batch-cost-${batch.id}`

    const handleOpenChange = (open: boolean) => {
        // Closing now would hide whether it was saved
        if(isPending) return
        setIsOpen(open)
        if(!open) return
        setCost(batch.cost ?? '')
        setMessage(undefined)
    }

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault()
        startSaving(async () => {
            clearLists()
            // Saving the same again changes nothing, so trying again is always fine
            const problem = await correctBatchCost(batch.id, cost).catch(() => 'No answer from the server. Try again.')
            startSaving(() => {
                setMessage(problem)
                if(!problem) setIsOpen(false)
            })
        })
    }

    return(
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type='button' size='sm' variant='ghost' aria-label={`Correct the cost of ${stockEntryTypes[batch.type].label} on ${batch.date}`}/>}><RiPencilLine/></DialogTrigger>
            <DialogContent>
                <form onSubmit={handleSubmit} className='grid gap-6'>
                    <DialogHeader>
                        <DialogTitle>Correct the cost</DialogTitle>
                        <DialogDescription>For everything that came in then, also what is sold already. The profit of those sales changes too.</DialogDescription>
                    </DialogHeader>
                    <div className='grid gap-2'>
                        <Label htmlFor={inputId}>Cost per unit</Label>
                        <Input id={inputId} type='text' inputMode='decimal' placeholder='0.00' value={cost} onChange={(event) => setCost(event.target.value)} autoComplete='off' maxLength={13} readOnly={isPending} aria-invalid={Boolean(message)} aria-describedby={message ? `${inputId}-message` : undefined} required/>
                        {message && <p id={`${inputId}-message`} role='alert' className='text-sm text-red-500'>{message}</p>}
                    </div>
                    <DialogFooter>
                        <Button type='submit' disabled={isPending || cost.trim() === (batch.cost ?? '')}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
