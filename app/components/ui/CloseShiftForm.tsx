'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import AmountField from './AmountField'
import { useAmounts } from './CurrencyProvider'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import type { CloseShiftState } from '@/app/actions/shifts'
import { toCents } from '@/app/lib/amounts'
import { clearLists } from '@/hooks/use-list'

type CloseShiftFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: CloseShiftState, formData: FormData) => Promise<CloseShiftState>
}

// Sent twice: the first time it asks to confirm the amount, and the second time it closes the shift. That also works without JavaScript.
export default function CloseShiftForm({ action: saveAction }: CloseShiftFormProps){
    const showAmount = useAmounts()
    const [data, action, isPending] = useActionState(saveAction, null)
    const [counted, setCounted] = useState(data?.counted ?? '')
    // Another amount has to be confirmed again
    const confirming = data?.confirming !== undefined && toCents(counted) === toCents(data.confirming) ? data.confirming : null

    // The value lives in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            {confirming !== null && <input type='hidden' name='confirmed' value={confirming}/>}
            <FormCard>
                <FormHeader level={2} title='Close shift' description='Count the cash first. What should be in the drawer is shown after closing.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'One moment...' : confirming === null ? 'Next' : 'Close shift'}</Button>
                </FormHeader>
                {data?.message && <p role='alert' className='text-red-500 text-sm'>{data.message}</p>}
                <AmountField id='shift-counted' name='counted' label='Counted cash' value={counted} onChange={setCounted} error={data?.error}>
                    <p role='status' className={confirming === null ? 'text-sm text-muted-foreground' : 'text-sm font-medium'}>
                        {confirming === null ? 'All the cash in the drawer, with the starting amount.' : `You counted ${showAmount(confirming)}. Press Close shift if that is right, because it can't be changed after.`}
                    </p>
                </AmountField>
            </FormCard>
        </form>
    )
}
