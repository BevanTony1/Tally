'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocationField from './LocationField'
import MethodField from './MethodField'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import type { ReturnFormState, ReturnValues } from '@/app/actions/returns'
import { splitRefund } from '@/app/lib/invoice-options'
import { units } from '@/app/lib/item-options'
import { toCents } from '@/app/lib/amounts'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { cashKey, largestPayment, type PaidPart, type PaymentOption } from '@/app/lib/payment-options'
import { quantityPrefix } from '@/app/lib/purchase-options'
import { calculateRefund, restockPrefix, type ReturnableLine } from '@/app/lib/return-options'
import { taxLabel, type TaxMode } from '@/app/lib/tax-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

type ReturnFormProps = {
    action: (prevState: ReturnFormState, formData: FormData) => Promise<ReturnFormState>
    sale: { id: number, date: string, locationId: number, payments: PaidPart[], taxMode: TaxMode, taxName: string, taxRate: string, lines: ReturnableLine[], invoice: { id: number, left: string } | null }
    locations: LocationOption[]
    methods: PaymentOption[]
    // The open shift of the user
    shift: { id: number, locationId: number } | null
    // Another one for each form, so sending the same one twice doesn't refund twice
    returnKey: string
}

// Only creates, because what came back is history
export default function ReturnForm({ action: saveAction, sale, locations, methods, shift, returnKey }: ReturnFormProps){
    const showAmount = useAmounts()
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<ReturnValues>({
        saved: {
            returnKey, saleId: String(sale.id), locationId: String(sale.locationId), date: '', refundMethod: largestPayment(sale.payments)?.method ?? cashKey, note: '', quantities: {},
            restock: Object.fromEntries(sale.lines.map((line) => [line.id, line.canRestock]))
        },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })

    // A line loses its field when someone else returned the rest of it meanwhile. What was typed there isn't sent, so it doesn't count.
    const sentQuantities = Object.fromEntries(sale.lines.map((line) => [line.id, line.remaining === '0' ? '' : value.quantities[line.id] ?? '']))
    const { total, taxAmount, lineAmounts } = calculateRefund({ mode: sale.taxMode, rate: sale.taxRate }, sale.lines, sentQuantities)
    const tax = taxLabel({ name: sale.taxName, rate: sale.taxRate })
    // For an invoice, what is left to pay goes down first. Only the rest is given back.
    const { refund, takenOff } = sale.invoice ? splitRefund(total, sale.invoice.left) : { refund: total, takenOff: '0.00' }
    const isOnlyTakenOff = sale.invoice !== null && toCents(refund) === BigInt(0)
    const amounts = [
        ...(sale.taxMode === 'added' ? [{ label: tax, amount: taxAmount, isTotal: false }] : []),
        ...(sale.invoice ? [] : [{ label: 'Refund', amount: total, isTotal: true }]),
        ...(sale.invoice ? [{ label: 'Came back', amount: total, isTotal: false }] : []),
        ...(sale.taxMode === 'included' ? [{ label: `Includes ${tax}`, amount: taxAmount, isTotal: false }] : []),
        ...(sale.invoice ? [{ label: `Taken off invoice #${sale.invoice.id}`, amount: takenOff, isTotal: false }, { label: 'Refund', amount: refund, isTotal: true }] : [])
    ]
    const showLocation = hasSeveralLocations(locations)
    const drawerText = !shift ? 'You have no open shift, so it isn\'t counted in one.'
        : showLocation && value.locationId !== String(shift.locationId) ? `Your shift #${shift.id} is at another location, so it isn't counted there.` : `It counts for your shift #${shift.id}.`
    const returnEverything = () => change({ quantities: Object.fromEntries(sale.lines.map((line) => [line.id, line.remaining === '0' ? '' : line.remaining])) })
    const errorText = (key: keyof ReturnValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='returnKey' value={value.returnKey}/>
            <input type='hidden' name='saleId' value={value.saleId}/>
            {/* What the screen says, so the server can check that it still applies and that nothing else is given back */}
            <input type='hidden' name='shiftId' value={shift?.id ?? ''}/>
            <input type='hidden' name='total' value={total}/>
            <input type='hidden' name='refund' value={refund}/>
            <FormCard>
                <FormHeader title={`Return from sale #${sale.id}`} description={`Sold on ${sale.date}. A return can't be changed later.`}>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p role='status' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-3'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                        <h2 className='text-sm font-medium'>What came back</h2>
                        <Button type='button' variant='outline' size='sm' onClick={returnEverything}>Return everything</Button>
                    </div>
                    {errorText('quantities')}
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Item</TableHead>
                                <TableHead className='w-36'>Came back now</TableHead>
                                <TableHead className='text-right'>Can come back</TableHead>
                                <TableHead>Back in stock</TableHead>
                                <TableHead>Unit</TableHead>
                                <TableHead className='text-right'>Price</TableHead>
                                <TableHead className='text-right'>Amount</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sale.lines.map((line, index) => (
                                <TableRow key={line.id}>
                                    <TableIndexCell index={index}/>
                                    <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.name}</TableCell>
                                    <TableCell>
                                        {/* Next to the name, so it is on the screen of a phone */}
                                        {line.remaining !== '0' && <Input name={`${quantityPrefix}${line.id}`} aria-label={`Came back now of ${line.name}`} type='text' inputMode='decimal' placeholder='0' value={value.quantities[line.id] ?? ''} onChange={(event) => change({ quantities: { ...value.quantities, [line.id]: event.target.value } }, `quantity-${line.id}`)} autoComplete='off' maxLength={14} className='min-w-20'/>}
                                    </TableCell>
                                    <TableCell className='text-right tabular-nums'>{line.remaining} of {line.quantity}</TableCell>
                                    <TableCell>
                                        {/* Services never had stock */}
                                        {line.remaining !== '0' && line.canRestock && <Checkbox name={`${restockPrefix}${line.id}`} aria-label={`Put ${line.name} back in stock`} checked={value.restock[line.id] ?? false} onCheckedChange={(isRestocked) => change({ restock: { ...value.restock, [line.id]: isRestocked } })}/>}
                                    </TableCell>
                                    <TableCell>{units[line.unit].label}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(line.price)}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(lineAmounts[line.id])}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    {/* Outside the table, which scrolls sideways on a small screen */}
                    <dl className='grid gap-2 rounded-lg bg-muted/50 p-3 text-sm'>
                        {amounts.map(({ label, amount, isTotal }) => (
                            <div key={label} className={cn('flex items-baseline justify-between gap-4', isTotal && 'text-lg font-medium')}>
                                <dt>{label}</dt>
                                <dd className='tabular-nums'>{showAmount(amount)}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    {isOnlyTakenOff ? <input type='hidden' name='refundMethod' value={cashKey}/> : <MethodField id='return-method' name='refundMethod' label='Refunded by' methods={methods} value={value.refundMethod} onChange={(refundMethod) => change({ refundMethod })}>
                        {sale.payments.length > 1 && <p className='text-sm text-muted-foreground wrap-anywhere'>Paid with {sale.payments.map(({ name, amount }) => `${name} ${showAmount(amount)}`).join(', ')}.</p>}
                        <p className='text-sm text-muted-foreground'>{value.refundMethod === cashKey ? `From the cash drawer. ${drawerText}` : 'Pay it back on your own device. The app only writes it down.'}</p>
                        {errorText('refundMethod')}
                    </MethodField>}
                    <div className='grid content-start gap-2'>
                        <Label id='return-date-label' htmlFor='return-date'>Date</Label>
                        <DatePicker id='return-date' name='date' labelId='return-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    {showLocation && <LocationField id='return-location' name='locationId' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>{errorText('locationId')}</LocationField>}
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='return-note'>Note</Label>
                        <Input id='return-note' name='note' type='text' placeholder='Why it came back' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} autoComplete='off' maxLength={255}/>
                        {errorText('note')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
