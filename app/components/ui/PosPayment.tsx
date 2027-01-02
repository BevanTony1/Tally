'use client'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAmounts } from './CurrencyProvider'
import { formatCents, toCents } from '@/app/lib/amounts'
import { cashKey, type Payment, type PaymentOption, type settlePayments } from '@/app/lib/payment-options'

type PosPaymentProps = {
    // In cents
    total: bigint
    methods: PaymentOption[]
    // At least one. Without splitting, the amount is only for cash.
    payments: Payment[]
    onChange: (payments: Payment[]) => void
    isSplit: boolean
    onSplitChange: (isSplit: boolean) => void
    settled: ReturnType<typeof settlePayments>
}

export default function PosPayment({ total, methods, payments, onChange, isSplit, onSplitChange, settled }: PosPaymentProps){
    const showAmount = useAmounts()

    // In the order they were chosen. One is always chosen, so tapping the last one again does nothing.
    const changeMethods = (chosen: string[]) => {
        if(chosen.length === 0) return
        const kept = payments.filter(({ method }) => chosen.includes(method))
        const added = chosen.filter((method) => !payments.some((payment) => payment.method === method))
        onChange([...kept, ...added.map((method) => ({ method, amount: '' }))])
    }
    const toggleSplit = () => {
        // The amount of something else than cash isn't shown anymore
        if(isSplit) onChange([payments[0]])
        onSplitChange(!isSplit)
    }
    const setAmount = (method: string, amount: string) => onChange(payments.map((payment) => payment.method === method ? { method, amount } : payment))
    const fillRest = (method: string) => {
        const others = payments.reduce((sum, payment) => payment.method === method ? sum : sum + (toCents(payment.amount) ?? BigInt(0)), BigInt(0))
        setAmount(method, formatCents(others < total ? total - others : BigInt(0)))
    }

    const fields = isSplit ? payments : payments.filter(({ method }) => method === cashKey)
    const isFilled = fields.some(({ amount }) => amount.trim() !== '')
    const hasCash = payments.some(({ method }) => method === cashKey)

    return(
        // One column that can shrink, so a long name is cut off instead of making the cart wider
        <div className='grid grid-cols-1 gap-4'>
            <div className='grid grid-cols-1 gap-2'>
                <div className='flex items-center justify-between gap-2'>
                    <Label id='pos-payment-label'>Payment</Label>
                    {methods.length > 1 && <Button type='button' size='sm' variant='ghost' onClick={toggleSplit}>{isSplit ? 'Use one payment' : 'Split payment'}</Button>}
                </div>
                <ToggleGroup variant='outline' size='lg' multiple={isSplit} aria-labelledby='pos-payment-label' value={payments.map(({ method }) => method)} onValueChange={changeMethods} className='w-full flex-wrap'>
                    {methods.map(({ key, name }) => <ToggleGroupItem key={key} value={key} className='max-w-full flex-auto'><span className='truncate'>{name}</span></ToggleGroupItem>)}
                </ToggleGroup>
                {isSplit && payments.length === 1 && <p className='text-sm text-muted-foreground'>Choose every way the customer pays with.</p>}
            </div>
            {fields.map(({ method, amount }) => {
                const id = `pos-amount-${method}`
                const isWrong = amount.trim() !== '' && toCents(amount) === null
                return(
                    <div key={method} className='grid gap-2'>
                        <Label htmlFor={id} className='wrap-anywhere'>{!isSplit ? 'Amount received' : method === cashKey ? 'Cash received' : methods.find(({ key }) => key === method)?.name ?? 'Amount'}</Label>
                        <InputGroup>
                            <InputGroupInput id={id} type='text' inputMode='decimal' autoComplete='off' maxLength={20} placeholder='0.00' value={amount} onChange={(event) => setAmount(method, event.target.value)} aria-invalid={isWrong || undefined} aria-describedby={isWrong ? `${id}-error` : undefined} className='tabular-nums'/>
                            <InputGroupAddon align='inline-end'>
                                <InputGroupButton onClick={() => fillRest(method)} aria-label={isSplit ? `Fill in the rest for ${methods.find(({ key }) => key === method)?.name}` : undefined}>{isSplit ? 'Rest' : 'Exact'}</InputGroupButton>
                            </InputGroupAddon>
                        </InputGroup>
                        {isWrong && <p id={`${id}-error`} className='text-sm text-red-500'>Must be a number like 500 or 500.50</p>}
                    </div>
                )
            })}
            {isFilled && (
                settled.problem === null ? hasCash && <p className='flex justify-between text-sm'><span>Change</span><span className='font-medium tabular-nums'>{showAmount(formatCents(settled.received - total))}</span></p>
                : settled.problem === 'short' ? <p className='text-sm text-red-500'>{showAmount(formatCents(settled.difference))} short</p>
                : settled.problem === 'over' ? <p className='text-sm text-red-500'>{showAmount(formatCents(settled.difference))} too much. Only cash can be more than the total.</p>
                : settled.problem === 'unused' ? <p className='text-sm text-red-500'>One of these has nothing left to pay. Tap it above to leave it out.</p>
                : fields.every(({ amount }) => amount.trim() === '' || toCents(amount) !== null) && <p className='text-sm text-muted-foreground'>Fill in an amount for each payment.</p>
            )}
        </div>
    )
}
