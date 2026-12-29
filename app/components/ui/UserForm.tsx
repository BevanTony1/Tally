'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { createUser } from '@/app/actions/users'

type UserFormProps = {
    roles: { id: number, name: string }[]
    // The role that is chosen at first
    defaultRoleId?: number
}

export default function UserForm({ roles, defaultRoleId }: UserFormProps){
    const [data, action, isPending] = useActionState(createUser, null)
    // Without JavaScript the page reloads, so what was typed comes back from the server
    const [name, setName] = useState(data?.inputs.name ?? '')
    const [email, setEmail] = useState(data?.inputs.email ?? '')
    const [password, setPassword] = useState('')
    const [role, setRole] = useState<string | null>(data?.inputs.roleId || (defaultRoleId === undefined ? null : String(defaultRoleId)))
    const items = roles.map((role) => ({ value: String(role.id), label: role.name }))

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title={name.trim() || 'New user'}>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='user-name'>Name</Label>
                        <Input id='user-name' name='name' type='text' placeholder='John Doe' value={name} onChange={(event) => setName(event.target.value)} autoComplete='off' required/>
                        {data?.errors.name && <p className='text-red-500 text-sm'>{data.errors.name[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='user-email'>Email</Label>
                        <Input id='user-email' name='email' type='email' placeholder='example@email.com' value={email} onChange={(event) => setEmail(event.target.value)} autoComplete='off' required/>
                        {data?.errors.email && <p className='text-red-500 text-sm'>{data.errors.email[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='user-password'>Password</Label>
                        <Input id='user-password' name='password' type='password' placeholder='At least 8 characters' value={password} onChange={(event) => setPassword(event.target.value)} autoComplete='new-password' minLength={8} required/>
                        {data?.errors.password && <p className='text-red-500 text-sm'>{data.errors.password[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='user-role'>Role</Label>
                        <Select name='roleId' items={items} value={role} onValueChange={(role) => role && setRole(role)} required>
                            <SelectTrigger id='user-role' className='w-full'>
                                <SelectValue placeholder='Select a role'/>
                            </SelectTrigger>
                            <SelectContent>
                                {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        {data?.errors.roleId && <p className='text-red-500 text-sm'>{data.errors.roleId[0]}</p>}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
