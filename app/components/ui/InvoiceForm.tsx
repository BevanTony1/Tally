'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAmounts } from './CurrencyProvider'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocationField from './LocationField'
import RecordPicker from './RecordPicker'
import SaleLinesField from './SaleLinesField'
import type { NewInvoiceFormState } from '@/app/actions/invoices'
import { formatCents } from '@/app/lib/amounts'
import type { InvoiceValues } from '@/app/lib/invoice-options'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { hasOtherTax, type QuotationForInvoice } from '@/app/lib/quotation-options'
import { emptySaleLine, sumLines, toSaleLineValues, type SellableItem } from '@/app/lib/sale-line-options'
import { addTax, type Tax } from '@/app/lib/tax-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { useFormRound } from '@/hooks/use-form-round'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

type InvoiceFormProps = {
    action: (prevState: NewInvoiceFormState, formData: FormData) => Promise<NewInvoiceFormState>
    customers: { id: number, name: string, phone: string }[]
    items: SellableItem[]
    locations: LocationOption[]
    tax: Tax
    // What it is made from, or nothing when it starts empty
    quotation?: QuotationForInvoice
    // Another one for each form, so sending the same one twice doesn't sell twice
    invoiceKey: string
}

type NewInvoiceFormProps = InvoiceFormProps & {
    // Of the invoices this user added. Several, because another tab can add one at the same moment.
    usedKeys: string[]
}

// Only creates. What can be changed later is in InvoiceEditForm.
export default function NewInvoiceForm({ invoiceKey, usedKeys, ...props }: NewInvoiceFormProps){
    const { key, round } = useFormRound(invoiceKey, usedKeys)
    return <InvoiceForm key={round} invoiceKey={key} {...props}/>
}

function InvoiceForm({ action: saveAction, customers, items, locations, tax, quotation, invoiceKey }: InvoiceFormProps){
    const showAmount = useAmounts()
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<InvoiceValues>({
        saved: {
            invoiceKey, customerId: quotation ? String(quotation.customerId) : '', locationId: '', date: '', dueDate: '', note: quotation?.note ?? '',
            lines: quotation ? toSaleLineValues(quotation.lines, items) : [emptySaleLine], quotationId: quotation ? String(quotation.id) : ''
        },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })

    // The quotation keeps the tax it was made with, and an invoice has the one of now
    const quotedTotal = quotation && hasOtherTax(quotation, tax) ? showAmount(quotation.total) : null
    const newTotal = quotation && showAmount(formatCents(addTax(sumLines(toSaleLineValues(quotation.lines, items)), tax).total))
    const errorText = (key: keyof InvoiceValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='invoiceKey' value={value.invoiceKey}/>
            <input type='hidden' name='quotationId' value={value.quotationId}/>
            <FormCard>
                <FormHeader title={quotation ? `New invoice from quotation #${quotation.id}` : 'New invoice'} description={`${quotation ? 'Starts with the prices that were quoted. ' : ''}Takes the items out of the stock now, to be paid later. What was sold can't be changed after this.`}>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                {quotation && today !== null && quotation.validUntil < today && <p className='text-sm text-orange-700 dark:text-orange-400'>This quotation was valid until {quotation.validUntil}. You can still make the invoice for these prices.</p>}
                {quotedTotal !== null && <p className='text-sm text-orange-700 dark:text-orange-400'>The tax was changed since this was quoted. The total was {quotedTotal}, and is {newTotal} with the tax of now.</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className={cn('grid content-start gap-2', !hasSeveralLocations(locations) && 'col-span-full')}>
                        <Label htmlFor='invoice-customer'>Customer</Label>
                        {/* An invoice is for who got the quotation */}
                        {quotation ? <><input type='hidden' name='customerId' value={value.customerId}/><Input id='invoice-customer' value={quotation.customer} readOnly/></> : <RecordPicker id='invoice-customer' name='customerId' records={customers} getLabel={(customer) => customer.name} getDetail={(customer) => customer.phone} value={value.customerId} onChange={(customerId) => change({ customerId })} placeholder='Search customers' emptyMessage='No customers yet. Add one on the Customers page.'/>}
                        {errorText('customerId')}
                    </div>
                    {hasSeveralLocations(locations) && <LocationField id='invoice-location' name='locationId' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>{errorText('locationId')}</LocationField>}
                    <div className='grid content-start gap-2'>
                        <Label id='invoice-date-label' htmlFor='invoice-date'>Invoice date</Label>
                        <DatePicker id='invoice-date' name='date' labelId='invoice-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label id='invoice-due-date-label' htmlFor='invoice-due-date'>Due date</Label>
                        <DatePicker id='invoice-due-date' name='dueDate' labelId='invoice-due-date-label' value={value.dueDate} onChange={(dueDate) => change({ dueDate })}/>
                        {errorText('dueDate')}
                    </div>
                </div>
                <SaleLinesField items={items} lines={value.lines} tax={tax} savedLines={quotation?.lines} error={result?.errors?.lines} onChange={(lines, typingIn) => change({ lines }, typingIn)}/>
                <div className='grid content-start gap-2'>
                    <Label htmlFor='invoice-note'>Note</Label>
                    <Textarea id='invoice-note' name='note' placeholder='Printed on the invoice, like how to pay' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} maxLength={5000} rows={3}/>
                    {errorText('note')}
                </div>
            </FormCard>
        </form>
    )
}
