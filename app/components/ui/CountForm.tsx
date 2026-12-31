'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocationField from './LocationField'
import type { CountFormState, CountValues } from '@/app/actions/counts'
import { allItems, scopeLabel, toScope } from '@/app/lib/count-options'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type CountFormProps = {
    action: (prevState: CountFormState, formData: FormData) => Promise<CountFormState>
    locations: LocationOption[]
    categories: string[]
    // Another one for each form, so sending the same one twice doesn't start two
    countKey: string
}

export default function CountForm({ action: saveAction, locations, categories, countKey }: CountFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, change } = useFormHistory<CountValues>({
        saved: { countKey, locationId: '', scope: allItems, note: '' },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs
    })
    const scopes = [null, ...categories].map((category) => ({ value: toScope(category), label: scopeLabel(category) }))
    const errorText = (key: keyof CountValues) => data?.errors?.[key] && <p className='text-red-500 text-sm'>{data.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='countKey' value={value.countKey}/>
            <FormCard>
                <FormHeader title='New stock count' description='The stock only changes when the count is finished.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {data?.message && <p role='alert' className='text-red-500 text-sm wrap-anywhere'>{data.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    {hasSeveralLocations(locations) && (
                        <LocationField id='count-location' name='locationId' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>{errorText('locationId')}</LocationField>
                    )}
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='count-scope'>Items</Label>
                        <Select name='scope' items={scopes} value={value.scope} onValueChange={(scope) => change({ scope: scope ?? allItems })}>
                            <SelectTrigger id='count-scope' className='w-full min-w-0'>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {scopes.map((scope) => <SelectItem key={scope.value} value={scope.value}>{scope.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {errorText('scope') || <p className='text-sm text-muted-foreground'>All of them, or one category.</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='count-note'>Note</Label>
                        <Input id='count-note' name='note' type='text' placeholder='Why, or who counts' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} autoComplete='off' maxLength={255}/>
                        {errorText('note')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
