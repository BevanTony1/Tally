'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import DeleteLocationButton from './DeleteLocationButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { LocationFormState, LocationValues } from '@/app/actions/locations'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type LocationFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: LocationFormState, formData: FormData) => Promise<LocationFormState>
    // The saved location, or nothing when creating one
    location?: LocationValues & { id: number, createdBy: string | null }
    canDelete?: boolean
}

export default function LocationForm({ action: saveAction, location, canDelete }: LocationFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<LocationValues>({
        saved: {
            name: location?.name ?? '',
            address: location?.address ?? ''
        },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs
    })

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    const errorText = (key: keyof LocationValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key][0]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader
                  title={location ? `Location #${location.id}` : value.name.trim() || 'New location'}
                  description={location && (location.createdBy ? `${location.name}, added by ${location.createdBy}` : location.name)}
                  isUpdated={Boolean(location) && isChanged}
                >
                    <ButtonGroup aria-label='Location actions'>
                        {location && (
                            <>
                                {canDelete && <DeleteLocationButton location={location} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved location can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(location) && !isChanged)}>{location ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='location-name'>Name</Label>
                        <Input id='location-name' name='name' type='text' placeholder='Downtown store' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='off' maxLength={255} required/>
                        {errorText('name')}
                    </div>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='location-address'>Address</Label>
                        <Textarea id='location-address' name='address' value={value.address} onChange={(event) => change({ address: event.target.value }, 'address')} maxLength={1000} rows={3}/>
                        {errorText('address')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
