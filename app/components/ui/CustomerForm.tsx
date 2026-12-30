'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import DeleteCustomerButton from './DeleteCustomerButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { CustomerFormState, CustomerValues } from '@/app/actions/customers'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type CustomerFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: CustomerFormState, formData: FormData) => Promise<CustomerFormState>
    // The saved customer, or nothing when creating one
    customer?: CustomerValues & { id: number, createdBy: string | null }
    canDelete?: boolean
}

export default function CustomerForm({ action: saveAction, customer, canDelete }: CustomerFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<CustomerValues>({
        saved: {
            name: customer?.name ?? '',
            phone: customer?.phone ?? '',
            email: customer?.email ?? '',
            address: customer?.address ?? ''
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

    const errorText = (key: keyof CustomerValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key][0]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader
                  title={customer ? `Customer #${customer.id}` : value.name.trim() || 'New customer'}
                  description={customer && (customer.createdBy ? `${customer.name}, added by ${customer.createdBy}` : customer.name)}
                  isUpdated={Boolean(customer) && isChanged}
                >
                    <ButtonGroup aria-label='Customer actions'>
                        {customer && (
                            <>
                                {canDelete && <DeleteCustomerButton customer={customer} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved customer can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(customer) && !isChanged)}>{customer ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='customer-name'>Name</Label>
                        <Input id='customer-name' name='name' type='text' placeholder='Maria Santos' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='off' maxLength={255} required/>
                        {errorText('name')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='customer-phone'>Phone</Label>
                        <Input id='customer-phone' name='phone' type='tel' value={value.phone} onChange={(event) => change({ phone: event.target.value }, 'phone')} autoComplete='off' maxLength={50}/>
                        {errorText('phone')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='customer-email'>Email</Label>
                        <Input id='customer-email' name='email' type='email' placeholder='maria@example.com' value={value.email} onChange={(event) => change({ email: event.target.value }, 'email')} autoComplete='off' maxLength={255}/>
                        {errorText('email')}
                    </div>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='customer-address'>Address</Label>
                        <Textarea id='customer-address' name='address' value={value.address} onChange={(event) => change({ address: event.target.value }, 'address')} maxLength={1000} rows={3}/>
                        {errorText('address')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
