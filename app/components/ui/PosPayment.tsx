'use client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAmounts } from './CurrencyProvider'
import { formatCents, toCents } from '@/app/lib/amounts'
import { paymentMethodNames, paymentMethods, type PaymentMethod } from '@/app/lib/sale-options'

type PosPaymentProps = {
    // In cents
    total: bigint
    method: PaymentMethod
    onMethodChange: (method: PaymentMethod) => void
    received: string
    onReceivedChange: (received: string) => void
}

export default function PosPayment({ total, method, onMethodChange, received, onReceivedChange }: PosPaymentProps){
    const showAmount = useAmounts()
    const cents = toCents(received)

    return(
        <div className='grid gap-4'>
            <div className='grid gap-2'>
                <Label id='pos-payment-label'>Payment</Label>
                {/* One is always chosen, so tapping it again does nothing */}
                <ToggleGroup variant='outline' size='lg' spacing={0} aria-labelledby='pos-payment-label' value={[method]} onValueChange={([next]) => { if(next) onMethodChange(next as PaymentMethod) }} className='w-full'>
                    {paymentMethodNames.map((name) => <ToggleGroupItem key={name} value={name} className='flex-1'>{paymentMethods[name].label}</ToggleGroupItem>)}
                </ToggleGroup>
            </div>
            {method === 'cash' && (
                <div className='grid gap-2'>
                    <Label htmlFor='pos-received'>Amount received</Label>
                    <div className='flex gap-2'>
                        <Input id='pos-received' type='text' inputMode='decimal' autoComplete='off' maxLength={20} placeholder='0.00' value={received} onChange={(event) => onReceivedChange(event.target.value)} className='tabular-nums'/>
                        <Button type='button' variant='outline' onClick={() => onReceivedChange(formatCents(total))}>Exact</Button>
                    </div>
                    {received.trim() !== '' && (
                        cents === null ? <p className='text-sm text-red-500'>Must be a number like 500 or 500.50</p>
                        : cents < total ? <p className='text-sm text-red-500'>{showAmount(formatCents(total - cents))} short</p>
                        : <p className='flex justify-between text-sm'><span>Change</span><span className='font-medium tabular-nums'>{showAmount(formatCents(cents - total))}</span></p>
                    )}
                </div>
            )}
        </div>
    )
}
