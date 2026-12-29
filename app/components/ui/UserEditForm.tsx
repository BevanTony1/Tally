'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import DeleteDialog from './DeleteDialog'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import { deleteUser, type UserEditFormState } from '@/app/actions/users'
import { useFormHistory } from '@/hooks/use-form-history'

type UserEditFormProps = {
    user: { id: number, name: string, email: string }
    // Bound to the user by the page. Binding it here, on every render, never finishes loading errors without JavaScript.
    action: (prevState: UserEditFormState, formData: FormData) => Promise<UserEditFormState>
    // Super admins can't delete themselves, so there is always one left
    isSelf: boolean
}

export default function UserEditForm({ user, action: saveUser, isSelf }: UserEditFormProps){
    const [data, action, isPending] = useActionState(saveUser, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved: { name: user.name, email: user.email },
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

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title={`User #${user.id}`} description={user.name} isUpdated={isChanged}>
                    <ButtonGroup aria-label='User actions'>
                        {!isSelf && (
                            <DeleteDialog
                              title='Delete this user?'
                              description={<><span className='font-medium text-foreground'>{user.name}</span> ({user.email}) and their todos will be deleted. This can&apos;t be undone.</>}
                              disabled={isPending}
                              onDelete={() => deleteUser(user.id)}
                            />
                        )}
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                        <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='user-name'>Name</Label>
                        <Input id='user-name' name='name' type='text' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='off' maxLength={255} required/>
                        {result?.errors?.name && <p className='text-red-500 text-sm'>{result.errors.name[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='user-email'>Email</Label>
                        <Input id='user-email' name='email' type='email' value={value.email} onChange={(event) => change({ email: event.target.value }, 'email')} autoComplete='off' maxLength={255} required/>
                        {result?.errors?.email && <p className='text-red-500 text-sm'>{result.errors.email[0]}</p>}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
