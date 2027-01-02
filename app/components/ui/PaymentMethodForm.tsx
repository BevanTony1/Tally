'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import DeletePaymentMethodButton from './DeletePaymentMethodButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { PaymentMethodFormState, PaymentMethodValues } from '@/app/actions/payment-methods'
import { maxMethodName } from '@/app/lib/payment-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type PaymentMethodFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: PaymentMethodFormState, formData: FormData) => Promise<PaymentMethodFormState>
    // The saved method, or nothing when creating one
    method?: PaymentMethodValues & { id: number, createdBy: string | null }
    canDelete?: boolean
}

export default function PaymentMethodForm({ action: saveAction, method, canDelete }: PaymentMethodFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<PaymentMethodValues>({
        saved: { name: method?.name ?? '', forSales: method?.forSales ?? true, forPurchases: method?.forPurchases ?? true },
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
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader
                  title={method ? `Payment method #${method.id}` : value.name.trim() || 'New payment method'}
                  description={method && (method.createdBy ? `${method.name}, added by ${method.createdBy}` : method.name)}
                  isUpdated={Boolean(method) && isChanged}
                >
                    <ButtonGroup aria-label='Payment method actions'>
                        {method && (
                            <>
                                {canDelete && <DeletePaymentMethodButton method={method} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved method can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(method) && !isChanged)}>{method ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-6'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='method-name'>Name</Label>
                        <Input id='method-name' name='name' type='text' placeholder='GCash' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='off' maxLength={maxMethodName} required aria-invalid={result?.nameError ? true : undefined} aria-describedby={result?.nameError ? 'method-name-error' : undefined}/>
                        {result?.nameError && <p id='method-name-error' className='text-red-500 text-sm'>{result.nameError}</p>}
                    </div>
                    <fieldset className='grid content-start gap-3'>
                        <legend className='mb-3 text-sm font-medium'>Can be chosen for</legend>
                        <div className='flex items-center gap-2'>
                            <Checkbox id='method-for-sales' name='forSales' checked={value.forSales} onCheckedChange={(forSales) => change({ forSales })}/>
                            <Label htmlFor='method-for-sales'>Sales and returns</Label>
                        </div>
                        <div className='flex items-center gap-2'>
                            <Checkbox id='method-for-purchases' name='forPurchases' checked={value.forPurchases} onCheckedChange={(forPurchases) => change({ forPurchases })}/>
                            <Label htmlFor='method-for-purchases'>Bills and expenses</Label>
                        </div>
                        <p className='text-sm text-muted-foreground'>What was saved with it keeps it, also after switching it off.</p>
                    </fieldset>
                </div>
            </FormCard>
        </form>
    )
}
