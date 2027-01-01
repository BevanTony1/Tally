'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import AmountField from './AmountField'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import type { PaymentFormState, PaymentValues } from '@/app/actions/bills'
import { billPaymentMethodNames, billPaymentMethods } from '@/app/lib/bill-options'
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
}

type NewPaymentFormProps = PaymentFormProps & {
    // Of the last payment this user added to the bill
    latestKey: string | undefined
}

// The amount is null while it wasn't typed. Then it is what is left.
type Draft = Omit<PaymentValues, 'amount'> & { amount: string | null }

const methodItems = billPaymentMethodNames.map((name) => ({ value: name, label: billPaymentMethods[name].label }))

// Only records a payment, the app doesn't send any money
export default function NewPaymentForm({ paymentKey, latestKey, ...props }: NewPaymentFormProps){
    const { key, round } = useFormRound(paymentKey, latestKey)
    return <PaymentForm key={round} paymentKey={key} {...props}/>
}

function PaymentForm({ action: saveAction, paymentKey, left }: PaymentFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<Draft>({
        saved: { paymentKey, date: '', amount: null, method: 'bank', note: '' },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data && !data.success ? data.inputs : undefined
    })
    const errorText = (key: keyof PaymentValues) => data?.errors?.[key] && <p className='text-red-500 text-sm'>{data.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='paymentKey' value={value.paymentKey}/>
            <FormCard>
                <FormHeader level={2} title='Add a payment' description='Records that you paid the supplier. The app doesn&apos;t send any money.'>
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
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='payment-method'>Method</Label>
                        <Select name='method' items={methodItems} value={value.method} onValueChange={(method) => method && change({ method })}>
                            <SelectTrigger id='payment-method' className='w-full min-w-0'>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {methodItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {errorText('method')}
                    </div>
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
