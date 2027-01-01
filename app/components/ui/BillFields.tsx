'use client'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import AmountField from './AmountField'
import { useAmounts } from './CurrencyProvider'
import DatePicker from './DatePicker'
import type { BillValues } from '@/app/actions/bills'
import { formatCents, toCents } from '@/app/lib/amounts'

type BillFieldsProps = {
    value: BillValues
    onChange: (changes: Partial<BillValues>, typingIn?: string) => void
    errors?: { [Key in keyof BillValues]?: string }
    // What the deliveries on the bill cost, or empty without any
    receiptsAmount: string
    dueDateHelp?: ReactNode
}

// How much a bill differs from what its deliveries cost, or nothing when it doesn't
export function BillDifference({ amount, receiptsAmount }: { amount: string, receiptsAmount: string }){
    const showAmount = useAmounts()
    const cents = toCents(amount)
    const receiptsCents = toCents(receiptsAmount)
    if(cents === null || receiptsCents === null || cents === receiptsCents) return null
    const isMore = cents > receiptsCents
    return <>{showAmount(formatCents(isMore ? cents - receiptsCents : receiptsCents - cents))} {isMore ? 'more' : 'less'} than what the deliveries cost.</>
}

// The fields of a bill that can still be changed later
export default function BillFields({ value, onChange, errors, receiptsAmount, dueDateHelp }: BillFieldsProps){
    const showAmount = useAmounts()
    const errorText = (key: keyof BillValues) => errors?.[key] && <p className='text-red-500 text-sm'>{errors[key]}</p>

    return(
        <>
            <div className='grid content-start gap-2'>
                <Label htmlFor='bill-number'>Bill number</Label>
                <Input id='bill-number' name='number' type='text' placeholder='The number on the bill' value={value.number} onChange={(event) => onChange({ number: event.target.value }, 'number')} autoComplete='off' maxLength={100}/>
                {errorText('number')}
            </div>
            <AmountField id='bill-amount' name='amount' label='Amount' value={value.amount} onChange={(amount) => onChange({ amount }, 'amount')} error={errors?.amount}>
                {receiptsAmount !== '' && toCents(value.amount) !== toCents(receiptsAmount) && (
                    <div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground'>
                        <span aria-live='polite'><BillDifference amount={value.amount} receiptsAmount={receiptsAmount}/></span>
                        <Button variant='link' className='h-auto p-0 text-foreground underline' onClick={() => onChange({ amount: receiptsAmount })}>Use {showAmount(receiptsAmount)}</Button>
                    </div>
                )}
            </AmountField>
            <div className='grid content-start gap-2'>
                <Label id='bill-date-label' htmlFor='bill-date'>Bill date</Label>
                <DatePicker id='bill-date' name='billDate' labelId='bill-date-label' value={value.billDate} onChange={(billDate) => onChange({ billDate })}/>
                {errorText('billDate')}
            </div>
            <div className='grid content-start gap-2'>
                <Label id='bill-due-date-label' htmlFor='bill-due-date'>Due date</Label>
                <DatePicker id='bill-due-date' name='dueDate' labelId='bill-due-date-label' value={value.dueDate} onChange={(dueDate) => onChange({ dueDate })}/>
                {errorText('dueDate')}
                {dueDateHelp && <p className='text-sm text-muted-foreground'>{dueDateHelp}</p>}
            </div>
            <div className='col-span-full grid content-start gap-2'>
                <Label htmlFor='bill-note'>Note</Label>
                <Textarea id='bill-note' name='note' value={value.note} onChange={(event) => onChange({ note: event.target.value }, 'note')} maxLength={5000} rows={2}/>
                {errorText('note')}
            </div>
        </>
    )
}
