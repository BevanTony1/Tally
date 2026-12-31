'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import CashFields from './CashFields'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import type { CashFormState, CashValues } from '@/app/actions/shifts'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type CashFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: CashFormState, formData: FormData) => Promise<CashFormState>
    // Another one for each form, so sending the same one twice doesn't count twice
    movementKey: string
}

// Only creates, because what went in or out is history
export default function CashForm({ action: saveAction, movementKey }: CashFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, change } = useFormHistory<CashValues>({
        saved: { movementKey, direction: 'out', amount: '', reason: '' },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data && !data.success ? data.inputs : undefined
    })

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader level={2} title='Cash in or out' description='For something other than a sale or a refund. It can&apos;t be changed later.'>
                    <Button type='submit' variant='outline' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {data?.message && <p role='alert' className='text-red-500 text-sm'>{data.message}</p>}
                <CashFields value={value} onChange={change} errors={data?.errors}/>
            </FormCard>
        </form>
    )
}
