'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import { updateProfile } from '@/app/actions/profile'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

export default function ProfileForm({ user }: { user: { name: string, email: string } }){
    const [data, action, isPending] = useActionState(updateProfile, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved: { name: user.name },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs,
        // The saved name can be the same as before, when only spaces around it were removed
        version: data?.savedAt
    })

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
                <FormHeader title='Profile' description={user.name} isUpdated={isChanged}>
                    <ButtonGroup aria-label='Profile actions'>
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                        <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='profile-name'>Name</Label>
                        <Input id='profile-name' name='name' type='text' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='name' maxLength={255} required/>
                        {result?.errors?.name && <p className='text-red-500 text-sm'>{result.errors.name[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='profile-email'>Email</Label>
                        <Input id='profile-email' type='email' value={user.email} autoComplete='email' aria-describedby='profile-email-help' className='text-muted-foreground' readOnly/>
                        <p id='profile-email-help' className='text-sm text-muted-foreground'>Only an administrator can change your email.</p>
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
