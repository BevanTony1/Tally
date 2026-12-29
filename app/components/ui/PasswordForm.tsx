'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import type { PasswordFormState } from '@/app/lib/new-user'

type PasswordFormProps = {
    title: string
    description: string
    action: (prevState: PasswordFormState, formData: FormData) => Promise<PasswordFormState>
    // Users have to know their password to change it, super admins can set one for others
    asksCurrent?: boolean
}

type PasswordInput = 'currentPassword' | 'password' | 'confirmPassword'

const newInputs: { name: PasswordInput, label: string }[] = [
    { name: 'password', label: 'New password' },
    { name: 'confirmPassword', label: 'Confirm new password' }
]

// Give it a key that changes with the password, so it is empty again once that was saved
export default function PasswordForm({ title, description, action: savePassword, asksCurrent = false }: PasswordFormProps){
    const [data, action, isPending] = useActionState(savePassword, null)
    const [value, setValue] = useState({ currentPassword: '', password: '', confirmPassword: '' })
    const inputs = asksCurrent ? [{ name: 'currentPassword' as const, label: 'Current password' }, ...newInputs] : newInputs

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title={title} level={2} description={description}>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {data?.message && <p className='text-red-500 text-sm'>{data.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    {inputs.map(({ name, label }) => (
                        <div key={name} className='grid content-start gap-2 first:nth-last-3:col-span-full'>
                            <Label htmlFor={`password-${name}`}>{label}</Label>
                            <Input
                              id={`password-${name}`}
                              name={name}
                              type='password'
                              placeholder={name === 'password' ? 'At least 8 characters' : undefined}
                              value={value[name]}
                              onChange={(event) => setValue({ ...value, [name]: event.target.value })}
                              autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
                              minLength={name === 'password' ? 8 : undefined}
                              required
                            />
                            {data?.errors?.[name] && <p className='text-red-500 text-sm'>{data.errors[name][0]}</p>}
                        </div>
                    ))}
                </div>
            </FormCard>
        </form>
    )
}
