'use client'
import { useActionState, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import FormHeader from './FormHeader'
import { createSection } from '@/app/actions/section'

export default function SectionForm(){

    const [data, action, isPending] = useActionState(createSection, null)
    // Without JavaScript the page reloads, so what was typed comes back from the server
    const [name, setName] = useState(data?.inputs?.section ?? '')

    // The value lives in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()} className='flex flex-col gap-6'>
            <FormHeader title={name.trim() || 'New section'}>
                <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
            </FormHeader>
            <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                <div className='grid content-start gap-2'>
                    <Label htmlFor='section'>Section Name</Label>
                    <Input
                      id='section'
                      name='section'
                      type='text'
                      placeholder='Name'
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />
                    {data?.errors?.section && <p className='text-red-500 text-sm'>{data.errors.section[0]}</p>}
                </div>
            </div>
        </form>
    )
}
