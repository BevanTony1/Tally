'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AmountField from './AmountField'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import MethodField from './MethodField'
import type { PaymentFormState, PaymentValues } from '@/app/actions/bills'
import { cashKey, startMethod, type PaymentOption } from '@/app/lib/payment-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { useFormRound } from '@/hooks/use-form-round'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

type PaymentFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: PaymentFormState, formData: FormData) => Promise<PaymentFormState>
    // Another one for each form, so sending the same one twice doesn't pay twice
    paymentKey: string
    // Usually all of it is paid at once
    left: string
    methods: PaymentOption[]
    // What the form starts with, when that isn't the usual one for paying someone
    firstMethod?: string
    description?: string
    // Only when cash counts for the drawer of a shift: the open one of the user, or null without one
    shiftId?: number | null
    // Cash is refused without an open shift then
    needsShift?: boolean
}

type NewPaymentFormProps = PaymentFormProps & {
    // Of the payments this user added to the bill
    usedKeys: string[]
}

// The amount is null while it wasn't typed. Then it is what is left.
type Draft = Omit<PaymentValues, 'amount'> & { amount: string | null }

// Only records a payment, the app doesn't send any money
export default function NewPaymentForm({ paymentKey, usedKeys, ...props }: NewPaymentFormProps){
    const { key, round } = useFormRound(paymentKey, usedKeys)
    return <PaymentForm key={round} paymentKey={key} {...props}/>
}

function PaymentForm({ action: saveAction, paymentKey, left, methods, firstMethod, description = 'Records that you paid the supplier. The app doesn\'t send any money.', shiftId, needsShift }: PaymentFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<Draft>({
        saved: { paymentKey, date: '', amount: null, method: firstMethod ?? startMethod(methods), note: '' },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data && !data.success ? data.inputs : undefined
    })
    const errorText = (key: keyof PaymentValues) => data?.errors?.[key] && <p className='text-red-500 text-sm'>{data.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='paymentKey' value={value.paymentKey}/>
            {/* What the screen says, so the server can check that it still applies */}
            {shiftId !== undefined && <input type='hidden' name='shiftId' value={shiftId ?? ''}/>}
            <FormCard>
                <FormHeader level={2} title='Add a payment' description={description}>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {data?.message && <p role='alert' className='text-red-500 text-sm'>{data.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <AmountField id='payment-amount' name='amount' label='Amount paid' value={value.amount ?? left} onChange={(amount) => change({ amount }, 'amount')} error={data?.errors?.amount}/>
                    <div className='grid content-start gap-2'>
                        <Label id='payment-date-label' htmlFor='payment-date'>Date</Label>
                        <DatePicker id='payment-date' name='date' labelId='payment-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <MethodField id='payment-method' name='method' methods={methods} value={value.method} onChange={(method) => change({ method })}>
                        {shiftId !== undefined && value.method === cashKey && <p className='text-sm text-muted-foreground'>{shiftId !== null ? `The cash counts for your shift #${shiftId}.` : needsShift ? 'Open a shift before you take cash.' : 'You have no open shift, so the cash isn\'t counted in one.'}</p>}
                        {errorText('method')}
                    </MethodField>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='payment-note'>Note</Label>
                        <Input id='payment-note' name='note' type='text' placeholder='Like the number of the check' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} autoComplete='off' maxLength={255}/>
                        {errorText('note')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
