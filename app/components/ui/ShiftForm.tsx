'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import AmountField from './AmountField'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocationField from './LocationField'
import type { ShiftFormState, ShiftValues } from '@/app/actions/shifts'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type ShiftFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: ShiftFormState, formData: FormData) => Promise<ShiftFormState>
    locations: LocationOption[]
    // Another one for each form, so sending the same one twice doesn't open two
    shiftKey: string
}

export default function ShiftForm({ action: saveAction, locations, shiftKey }: ShiftFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, change } = useFormHistory<ShiftValues>({
        saved: { shiftKey, locationId: '', startingAmount: '' },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs
    })

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='shiftKey' value={value.shiftKey}/>
            <FormCard>
                <FormHeader title='New shift' description='For yourself. Your sales count for it until you close it.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {data?.message && <p role='alert' className='text-red-500 text-sm'>{data.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    {hasSeveralLocations(locations) && (
                        <LocationField id='shift-location' name='locationId' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>
                            {data?.errors?.locationId && <p className='text-red-500 text-sm'>{data.errors.locationId}</p>}
                        </LocationField>
                    )}
                    <AmountField id='shift-starting' name='startingAmount' label='Starting amount' value={value.startingAmount} onChange={(startingAmount) => change({ startingAmount }, 'startingAmount')} error={data?.errors?.startingAmount}>
                        <p className='text-sm text-muted-foreground'>The cash that is in the drawer now.</p>
                    </AmountField>
                </div>
            </FormCard>
        </form>
    )
}
