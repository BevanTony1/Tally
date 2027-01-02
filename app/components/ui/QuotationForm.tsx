'use client'
import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAmounts } from './CurrencyProvider'
import DatePicker from './DatePicker'
import DeleteQuotationButton from './DeleteQuotationButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import PrintQuotationButton from './PrintQuotationButton'
import QuotationStatusBadge from './QuotationStatusBadge'
import RecordPicker from './RecordPicker'
import SaleLinesField from './SaleLinesField'
import UndoResetButtons from './UndoResetButtons'
import type { QuotationFormState } from '@/app/actions/quotations'
import { invoiceRoute } from '@/app/lib/invoice-options'
import { hasOtherTax, type QuotationForInvoice, type QuotationValues } from '@/app/lib/quotation-options'
import { emptySaleLine, isOutdatedLine, toSaleLineValues, type SellableItem } from '@/app/lib/sale-line-options'
import type { Tax } from '@/app/lib/tax-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { useFormRound } from '@/hooks/use-form-round'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

type QuotationFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: QuotationFormState, formData: FormData) => Promise<QuotationFormState>
    customers: { id: number, name: string, phone: string }[]
    items: SellableItem[]
    tax: Tax
    // Another one for each form, so sending the same one twice doesn't save it twice
    quotationKey: string
    // The saved one, or nothing when creating one
    quotation?: QuotationForInvoice & { date: string, invoiceId: number | null }
    canDelete?: boolean
    canInvoice?: boolean
}

// usedKeys are of the quotations this user added. Several, because another tab can add one at the same moment.
export function NewQuotationForm({ quotationKey, usedKeys, ...props }: QuotationFormProps & { usedKeys: string[] }){
    const { key, round } = useFormRound(quotationKey, usedKeys)
    return <QuotationForm key={round} quotationKey={key} {...props}/>
}

export default function QuotationForm({ action: saveAction, customers, items, tax, quotationKey, quotation, canDelete, canInvoice }: QuotationFormProps){
    const showAmount = useAmounts()
    const [data, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<QuotationValues>({
        saved: {
            quotationKey, customerId: quotation ? String(quotation.customerId) : '', date: quotation?.date ?? '', validUntil: quotation?.validUntil ?? '', note: quotation?.note ?? '',
            lines: quotation ? toSaleLineValues(quotation.lines, items) : [emptySaleLine]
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

    // Saving takes the sizes and the tax of now, so that is useful without changing anything in the form
    const isOtherTax = quotation !== undefined && hasOtherTax(quotation, tax)
    const isOutdated = isOtherTax || (quotation !== undefined && value.lines.some((line) => isOutdatedLine(line, items, quotation.lines)))
    const errorText = (key: keyof QuotationValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='quotationKey' value={value.quotationKey}/>
            <FormCard>
                <FormHeader
                  title={quotation ? `Quotation #${quotation.id}` : 'New quotation'}
                  description={quotation ? <QuotationStatusBadge quotation={quotation}/> : 'Tells a customer what something costs. Nothing is taken out of the stock.'}
                  isUpdated={Boolean(quotation) && isChanged}
                >
                    {/* These use what was saved, so changes have to be saved first */}
                    {quotation && <PrintQuotationButton id={quotation.id} disabled={isPending || isChanged}/>}
                    {quotation && canInvoice && (isPending || isChanged
                        ? <Button type='button' variant='outline' disabled>Create invoice</Button>
                        : <Button variant='outline' nativeButton={false} render={<Link href={`${invoiceRoute}/new?quotation=${quotation.id}`}/>}>Create invoice</Button>)}
                    <ButtonGroup aria-label='Quotation actions'>
                        {quotation && (
                            <>
                                {canDelete && <DeleteQuotationButton quotationId={quotation.id} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        <Button type='submit' disabled={isPending || (Boolean(quotation) && !isChanged && !isOutdated)}>{quotation ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                {quotation && isOtherTax && <p className='text-sm text-orange-700 dark:text-orange-400'>The tax was changed since this was saved with a total of {showAmount(quotation.total)}. Below is the total with the tax of now. Press Save to use that.</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='quotation-customer'>Customer</Label>
                        <RecordPicker id='quotation-customer' name='customerId' records={customers} getLabel={(customer) => customer.name} getDetail={(customer) => customer.phone} value={value.customerId} onChange={(customerId) => change({ customerId })} placeholder='Search customers' emptyMessage='No customers yet. Add one on the Customers page.'/>
                        {errorText('customerId')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label id='quotation-date-label' htmlFor='quotation-date'>Quotation date</Label>
                        <DatePicker id='quotation-date' name='date' labelId='quotation-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label id='quotation-valid-until-label' htmlFor='quotation-valid-until'>Valid until</Label>
                        <DatePicker id='quotation-valid-until' name='validUntil' labelId='quotation-valid-until-label' value={value.validUntil} onChange={(validUntil) => change({ validUntil })}/>
                        {errorText('validUntil')}
                    </div>
                </div>
                <SaleLinesField items={items} lines={value.lines} tax={tax} savedLines={quotation?.lines} error={result?.errors?.lines} onChange={(lines, typingIn) => change({ lines }, typingIn)}/>
                <div className='grid content-start gap-2'>
                    <Label htmlFor='quotation-note'>Note</Label>
                    <Textarea id='quotation-note' name='note' placeholder='Printed on the quotation, like when you can deliver' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} maxLength={5000} rows={3}/>
                    {errorText('note')}
                </div>
            </FormCard>
        </form>
    )
}
