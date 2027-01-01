'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import BillFields from './BillFields'
import BillReceipts from './BillReceipts'
import BillStatusBadge from './BillStatusBadge'
import DeleteBillButton from './DeleteBillButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { BillFormState, BillValues } from '@/app/actions/bills'
import { sumAmounts } from '@/app/lib/bill-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type BillEditFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: BillFormState, formData: FormData) => Promise<BillFormState>
    bill: BillValues & {
        id: number, supplier: string, paid: string, createdBy: string | null
        receipts: { id: number, orderId: number, date: string, note: string, amount: string }[]
    }
    // Another one after every save, also by someone else
    version: number
    // Not while it has payments
    canDelete: boolean
    canOpenReceipts: boolean
}

export default function BillEditForm({ action: saveAction, bill, version, canDelete, canOpenReceipts }: BillEditFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    // What the form started with
    const [start, setStart] = useState<{ round: number, version: number, data: BillFormState }>({ round: 0, version, data: null })
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<BillValues>({
        saved: { number: bill.number, billDate: bill.billDate, dueDate: bill.dueDate, amount: bill.amount, note: bill.note },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.success ? undefined : data?.inputs,
        version: start.round
    })
    // Starts over once this form was saved. What someone else saved only shows when nothing was changed here, so nobody loses what they typed.
    if((data?.success && data !== start.data) || (!isChanged && version !== start.version)) setStart({ round: start.round + 1, version, data })

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader
                  title={`Bill #${bill.id}`}
                  description={<span className='flex flex-wrap items-center gap-2'><BillStatusBadge bill={bill}/><span className='wrap-anywhere'>{bill.supplier}{bill.createdBy && `, added by ${bill.createdBy}`}</span></span>}
                  isUpdated={isChanged}
                >
                    <ButtonGroup aria-label='Bill actions'>
                        {canDelete && <DeleteBillButton bill={bill} disabled={isPending}/>}
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                        <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <BillFields value={value} onChange={change} errors={result?.errors} receiptsAmount={sumAmounts(bill.receipts.map((receipt) => receipt.amount))}/>
                </div>
                <BillReceipts receipts={bill.receipts} canOpen={canOpenReceipts}/>
            </FormCard>
        </form>
    )
}
