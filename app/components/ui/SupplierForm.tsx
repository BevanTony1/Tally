'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import DeleteSupplierButton from './DeleteSupplierButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { SupplierFormState, SupplierValues } from '@/app/actions/suppliers'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type SupplierFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: SupplierFormState, formData: FormData) => Promise<SupplierFormState>
    // The saved supplier, or nothing when creating one
    supplier?: SupplierValues & { id: number, createdBy: string | null }
    canDelete?: boolean
}

export default function SupplierForm({ action: saveAction, supplier, canDelete }: SupplierFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<SupplierValues>({
        saved: {
            name: supplier?.name ?? '',
            contactPerson: supplier?.contactPerson ?? '',
            phone: supplier?.phone ?? '',
            email: supplier?.email ?? '',
            address: supplier?.address ?? '',
            paymentTerms: supplier?.paymentTerms ?? ''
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

    const errorText = (key: keyof SupplierValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key][0]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader
                  title={supplier ? `Supplier #${supplier.id}` : value.name.trim() || 'New supplier'}
                  description={supplier && (supplier.createdBy ? `${supplier.name}, added by ${supplier.createdBy}` : supplier.name)}
                  isUpdated={Boolean(supplier) && isChanged}
                >
                    <ButtonGroup aria-label='Supplier actions'>
                        {supplier && (
                            <>
                                {canDelete && <DeleteSupplierButton supplier={supplier} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved supplier can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(supplier) && !isChanged)}>{supplier ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='supplier-name'>Name</Label>
                        <Input id='supplier-name' name='name' type='text' placeholder='Paper Trading Co.' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='off' maxLength={255} required/>
                        {errorText('name')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='supplier-contact-person'>Contact person</Label>
                        <Input id='supplier-contact-person' name='contactPerson' type='text' value={value.contactPerson} onChange={(event) => change({ contactPerson: event.target.value }, 'contactPerson')} autoComplete='off' maxLength={255}/>
                        {errorText('contactPerson')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='supplier-phone'>Phone</Label>
                        <Input id='supplier-phone' name='phone' type='tel' value={value.phone} onChange={(event) => change({ phone: event.target.value }, 'phone')} autoComplete='off' maxLength={50}/>
                        {errorText('phone')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='supplier-email'>Email</Label>
                        <Input id='supplier-email' name='email' type='email' placeholder='orders@example.com' value={value.email} onChange={(event) => change({ email: event.target.value }, 'email')} autoComplete='off' maxLength={255}/>
                        {errorText('email')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='supplier-payment-terms'>Payment terms in days</Label>
                        <Input id='supplier-payment-terms' name='paymentTerms' type='text' inputMode='numeric' placeholder='30' value={value.paymentTerms} onChange={(event) => change({ paymentTerms: event.target.value }, 'paymentTerms')} autoComplete='off' maxLength={3} aria-describedby='supplier-payment-terms-help'/>
                        {errorText('paymentTerms')}
                        <p id='supplier-payment-terms-help' className='text-sm text-muted-foreground'>Fills in the due date of new bills. Leave it empty without an agreement.</p>
                    </div>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='supplier-address'>Address</Label>
                        <Textarea id='supplier-address' name='address' value={value.address} onChange={(event) => change({ address: event.target.value }, 'address')} maxLength={1000} rows={3}/>
                        {errorText('address')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
