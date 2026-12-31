'use client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import AmountField from './AmountField'
import type { CashFormState, CashValues } from '@/app/actions/shifts'

type CashFieldsProps = {
    value: CashValues
    onChange: (changes: Partial<CashValues>, typingIn?: string) => void
    errors?: NonNullable<CashFormState>['errors']
}

const directions = [{ value: 'out', label: 'Taken out' }, { value: 'in', label: 'Put in' }] as const

// The fields for cash in or out, on the page of the shift and in the Point of Sale
export default function CashFields({ value, onChange, errors }: CashFieldsProps){
    return(
        <div className='grid gap-6'>
            <input type='hidden' name='movementKey' value={value.movementKey}/>
            <RadioGroup name='direction' aria-label='Direction' value={value.direction} onValueChange={(direction) => onChange({ direction: direction as CashValues['direction'] })} className='flex flex-wrap gap-6'>
                {directions.map((direction) => (
                    <Label key={direction.value} className='font-normal'><RadioGroupItem value={direction.value}/>{direction.label}</Label>
                ))}
            </RadioGroup>
            <AmountField id='cash-amount' name='amount' label='Amount' value={value.amount} onChange={(amount) => onChange({ amount }, 'amount')} error={errors?.amount}/>
            <div className='grid content-start gap-2'>
                <Label htmlFor='cash-reason'>Reason</Label>
                <Input id='cash-reason' name='reason' type='text' placeholder='Change from the bank' value={value.reason} onChange={(event) => onChange({ reason: event.target.value }, 'reason')} autoComplete='off' maxLength={255} aria-required aria-invalid={errors?.reason ? true : undefined} aria-describedby={errors?.reason ? 'cash-reason-error' : undefined}/>
                {errors?.reason && <p id='cash-reason-error' className='text-red-500 text-sm'>{errors.reason}</p>}
            </div>
        </div>
    )
}
