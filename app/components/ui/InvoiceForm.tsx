'use client'
import { useActionState } from 'react'
import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAmounts } from './CurrencyProvider'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ItemPicker from './ItemPicker'
import LocationField from './LocationField'
import RecordPicker from './RecordPicker'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitSelect from './UnitSelect'
import type { NewInvoiceFormState } from '@/app/actions/invoices'
import { formatCents, lineCents } from '@/app/lib/amounts'
import type { ItemBarcode } from '@/app/lib/barcode-options'
import type { InvoiceLineValues, InvoiceValues } from '@/app/lib/invoice-options'
import { units, type Unit } from '@/app/lib/item-options'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { addTax, taxLabel, type Tax } from '@/app/lib/tax-options'
import { ownSize, sizeText, type ItemUnit } from '@/app/lib/unit-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { useFormRound } from '@/hooks/use-form-round'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

const emptyLine: InvoiceLineValues = { itemId: '', unit: '', quantity: '', price: '' }

type InvoiceFormProps = {
    action: (prevState: NewInvoiceFormState, formData: FormData) => Promise<NewInvoiceFormState>
    customers: { id: number, name: string, phone: string }[]
    // Only with the units that have a price, because the others are for buying
    items: { id: number, name: string, sku: string, barcodes: ItemBarcode[], unit: Unit, price: string | null, units: ItemUnit[] }[]
    locations: LocationOption[]
    tax: Tax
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

function InvoiceForm({ action: saveAction, customers, items, locations, tax, invoiceKey }: InvoiceFormProps){
    const showAmount = useAmounts()
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<InvoiceValues>({
        saved: { invoiceKey, customerId: '', locationId: '', date: '', dueDate: '', note: '', lines: [emptyLine] },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })

    const changeLine = (index: number, changes: Partial<InvoiceLineValues>, typingIn?: string) => (
        change({ lines: value.lines.map((line, other) => other === index ? { ...line, ...changes } : line) }, typingIn && `${typingIn}-${index}`)
    )
    // The price of the item comes along, and can be changed after that
    const pickUnit = (index: number, itemId: string, unit?: Unit) => {
        const item = items.find((item) => String(item.id) === itemId)
        const other = item?.units.find((option) => option.unit === unit)
        changeLine(index, { itemId, unit: other?.unit ?? '', price: (other ?? item)?.price ?? '' })
    }
    const subtotal = value.lines.reduce((sum, line) => sum + (lineCents(line.quantity, line.price) ?? BigInt(0)), BigInt(0))
    const { total, taxAmount } = addTax(subtotal, tax)
    const amounts = [
        ...(tax.mode === 'added' ? [{ label: 'Subtotal', cents: subtotal, isTotal: false }, { label: taxLabel(tax), cents: taxAmount, isTotal: false }] : []),
        { label: 'Total', cents: total, isTotal: true },
        ...(tax.mode === 'included' ? [{ label: `Includes ${taxLabel(tax)}`, cents: taxAmount, isTotal: false }] : [])
    ]
    // With the unit and its size as shown, so the server can check that a box still holds as much as the user saw
    const sentLines = value.lines.map((line) => {
        const item = items.find((item) => String(item.id) === line.itemId)
        const unit = line.unit || item?.unit || ''
        return { ...line, unit, size: item && (unit === item.unit ? ownSize : item.units.find((other) => other.unit === unit)?.size) }
    })
    const errorText = (key: keyof InvoiceValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='invoiceKey' value={value.invoiceKey}/>
            <input type='hidden' name='lines' value={JSON.stringify(sentLines)}/>
            {/* What the screen says, so the server can check that it still applies */}
            <input type='hidden' name='total' value={formatCents(total)}/>
            <input type='hidden' name='taxAmount' value={formatCents(taxAmount)}/>
            <FormCard>
                <FormHeader title='New invoice' description='Takes the items out of the stock now, to be paid later. What was sold can&apos;t be changed after this.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className={cn('grid content-start gap-2', !hasSeveralLocations(locations) && 'col-span-full')}>
                        <Label htmlFor='invoice-customer'>Customer</Label>
                        <RecordPicker id='invoice-customer' name='customerId' records={customers} getLabel={(customer) => customer.name} getDetail={(customer) => customer.phone} value={value.customerId} onChange={(customerId) => change({ customerId })} placeholder='Search customers' emptyMessage='No customers yet. Add one on the Customers page.'/>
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
                <div className='grid gap-3'>
                    <div className='flex flex-wrap items-center justify-between gap-4'>
                        <h2 className='text-sm font-medium'>Items</h2>
                        <Button type='button' variant='outline' onClick={() => change({ lines: [...value.lines, emptyLine] })}><RiAddLine data-icon='inline-start'/>Add item</Button>
                    </div>
                    {errorText('lines')}
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Item</TableHead>
                                <TableHead>Unit</TableHead>
                                <TableHead className='w-32'>Quantity</TableHead>
                                <TableHead className='w-36'>Price per unit</TableHead>
                                <TableHead className='w-32 text-right'>Amount</TableHead>
                                <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {value.lines.map((line, index) => {
                                const item = items.find((item) => String(item.id) === line.itemId)
                                const unit = (line.unit || item?.unit) as Unit | undefined
                                const options = item ? [item.unit, ...item.units.map((other) => other.unit)] : []
                                const size = item && (unit === item.unit ? ownSize : item.units.find((other) => other.unit === unit)?.size)
                                const cents = lineCents(line.quantity, line.price)
                                return(
                                    <TableRow key={index}>
                                        <TableIndexCell index={index}/>
                                        <TableCell className='min-w-64'><ItemPicker aria-label={`Item on line ${index + 1}`} items={items} value={line.itemId} onChange={(itemId, unit) => pickUnit(index, itemId, unit)}/></TableCell>
                                        <TableCell className='min-w-32'>
                                            {item && unit && (options.length > 1 ? <UnitSelect aria-label={`Unit on line ${index + 1}`} options={options} value={unit} onChange={(unit) => pickUnit(index, line.itemId, unit)}/> : units[unit].label)}
                                            {item && size && sizeText(size, item.unit) && <span className='mt-1 block text-xs text-muted-foreground'>{sizeText(size, item.unit)}</span>}
                                        </TableCell>
                                        <TableCell><Input aria-label={`Quantity on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0' value={line.quantity} onChange={(event) => changeLine(index, { quantity: event.target.value }, 'quantity')} autoComplete='off' maxLength={14} className='min-w-20'/></TableCell>
                                        <TableCell><Input aria-label={`Price per unit on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0.00' value={line.price} onChange={(event) => changeLine(index, { price: event.target.value }, 'price')} autoComplete='off' maxLength={13} className='min-w-24'/></TableCell>
                                        <TableCell className='text-right tabular-nums'>{cents !== null && showAmount(formatCents(cents))}</TableCell>
                                        <TableCell>
                                            <Button type='button' size='sm' variant='ghost' disabled={value.lines.length === 1} onClick={() => change({ lines: value.lines.filter((_, other) => other !== index) })} aria-label={`Remove line ${index + 1}`}><RiCloseLine/></Button>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                    {/* Outside the table, which scrolls sideways on a small screen */}
                    <dl className='grid gap-2 rounded-lg bg-muted/50 p-3 text-sm'>
                        {amounts.map(({ label, cents, isTotal }) => (
                            <div key={label} className={cn('flex items-baseline justify-between gap-4', isTotal && 'text-lg font-medium')}>
                                <dt>{label}</dt>
                                <dd className='tabular-nums'>{showAmount(formatCents(cents))}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
                <div className='grid content-start gap-2'>
                    <Label htmlFor='invoice-note'>Note</Label>
                    <Textarea id='invoice-note' name='note' placeholder='Printed on the invoice, like how to pay' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} maxLength={5000} rows={3}/>
                    {errorText('note')}
                </div>
            </FormCard>
        </form>
    )
}
