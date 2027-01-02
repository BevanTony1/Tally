'use client'
import { useActionState, useRef, useState, type KeyboardEvent } from 'react'
import { RiBarcodeLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import LocationField from './LocationField'
import RecordPicker from './RecordPicker'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitCell from './UnitCell'
import type { ReceiptFormState, ReceiptValues } from '@/app/actions/receiving'
import { findBarcode, isScanned, type ItemBarcode } from '@/app/lib/barcode-options'
import { unitWord, type Unit } from '@/app/lib/item-options'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { quantityPrefix } from '@/app/lib/purchase-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

type OpenOrder = {
    id: number, supplier: string, orderDate: string
    lines: { id: number, item: string, sku: string, barcodes: ItemBarcode[], unit: Unit, ownUnit: Unit, unitSize: string, quantity: string, remaining: string }[]
}

type ReceiptFormProps = {
    action: (prevState: ReceiptFormState, formData: FormData) => Promise<ReceiptFormState>
    // The orders something can still arrive from
    orders: OpenOrder[]
    locations: LocationOption[]
    // The order that was chosen on another screen
    orderId?: number
}

// Usually everything that is still open arrives
const allRemaining = (order: OpenOrder | undefined) => Object.fromEntries(order?.lines.map((line) => [line.id, line.remaining]) ?? [])

const scanId = 'receipt-scan'
const arrivedId = (lineId: number) => `arrived-${lineId}`

function focusInput(id: string){
    const input = document.getElementById(id)
    if(input instanceof HTMLInputElement){
        input.focus()
        input.select()
    }
}

// Only creates, because what was received is history
export default function ReceiptForm({ action: saveAction, orders, locations, orderId }: ReceiptFormProps){
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const chosen = orders.find((order) => order.id === orderId)
    const { value, change } = useFormHistory<ReceiptValues>({
        saved: { orderId: chosen ? String(chosen.id) : '', locationId: '', date: '', note: '', quantities: allRemaining(chosen) },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })
    const order = orders.find((order) => String(order.id) === value.orderId)

    const [scan, setScan] = useState('')
    const [scanMessage, setScanMessage] = useState<{ text: string, isProblem: boolean } | null>(null)
    // Whether the field of a line was reached by scanning. Then Enter goes back to scan the next one.
    const hasScanned = useRef(false)

    const pickOrder = (orderId: string) => {
        change({ orderId, quantities: allRemaining(orders.find((order) => String(order.id) === orderId)) })
        setScan('')
        setScanMessage(null)
    }

    // A scanner types the code and presses Enter, which shouldn't submit the form
    const handleScan = (event: KeyboardEvent<HTMLInputElement>) => {
        // Enter can also confirm what is typed with an input method, like for Japanese
        if(event.key !== 'Enter' || event.nativeEvent.isComposing) return
        event.preventDefault()
        if(scan.trim() === '') return
        const line = order?.lines.find((line) => isScanned(line, scan))
        if(!line){
            // Selected, so the next scan replaces it
            event.currentTarget.select()
            return setScanMessage({ text: `"${scan.trim()}" isn't something that still has to arrive from this order.`, isProblem: true })
        }
        const barcode = findBarcode(line, scan)
        const scannedUnit = barcode && (barcode.unit ?? line.ownUnit)
        setScan('')
        // What is filled in counts in the unit of the order
        setScanMessage(scannedUnit && scannedUnit !== line.unit ? { text: `You scanned ${line.item} per ${unitWord(scannedUnit)}, but it was ordered per ${unitWord(line.unit)}. Fill in how many of those arrived.`, isProblem: false } : null)
        focusInput(arrivedId(line.id))
        hasScanned.current = true
    }

    const handleArrivedKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if(event.key !== 'Enter' || event.nativeEvent.isComposing || !hasScanned.current) return
        event.preventDefault()
        setScanMessage(null)
        focusInput(scanId)
    }
    const errorText = (key: keyof ReceiptValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title='Receive a purchase order' description='Adds what arrived to the stock. This can&apos;t be changed later.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='receipt-order'>Purchase order</Label>
                        <RecordPicker id='receipt-order' name='orderId' records={orders} getLabel={(order) => `#${order.id} ${order.supplier}`} getDetail={(order) => order.orderDate} value={value.orderId} onChange={pickOrder} placeholder='Search by number or supplier' emptyMessage='No orders to receive. Place a purchase order first.'/>
                        {errorText('orderId')}
                    </div>
                    {hasSeveralLocations(locations) && <LocationField id='receipt-location' name='locationId' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>{errorText('locationId')}</LocationField>}
                    <div className='grid content-start gap-2'>
                        <Label id='receipt-date-label' htmlFor='receipt-date'>Date</Label>
                        <DatePicker id='receipt-date' name='date' labelId='receipt-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='receipt-note'>Delivery note</Label>
                        <Input id='receipt-note' name='note' type='text' placeholder='The number on it, or a remark' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} autoComplete='off' maxLength={255}/>
                        {errorText('note')}
                    </div>
                </div>
                <div className='grid gap-3'>
                    <h2 className='text-sm font-medium'>What arrived</h2>
                    {errorText('quantities')}
                    {order && (
                        <InputGroup className='max-w-md'>
                            <InputGroupAddon><RiBarcodeLine/></InputGroupAddon>
                            <InputGroupInput id={scanId} type='text' autoComplete='off' placeholder='Scan an item to go to its line' aria-label='Scan an item' value={scan} onFocus={() => { hasScanned.current = false }} onChange={(event) => { setScan(event.target.value); setScanMessage(null) }} onKeyDown={handleScan}/>
                        </InputGroup>
                    )}
                    <p role='status' className={cn('text-sm wrap-anywhere empty:hidden', scanMessage?.isProblem ? 'text-red-500' : 'text-muted-foreground')}>{scanMessage?.text}</p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Item</TableHead>
                                <TableHead>SKU</TableHead>
                                <TableHead>Unit</TableHead>
                                <TableHead className='text-right'>Ordered</TableHead>
                                <TableHead className='text-right'>Still open</TableHead>
                                <TableHead className='w-36'>Arrived now</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {order?.lines.map((line, index) => (
                                <TableRow key={line.id}>
                                    <TableIndexCell index={index}/>
                                    <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>{line.item}</TableCell>
                                    <TableCell className='text-muted-foreground'>{line.sku}</TableCell>
                                    <UnitCell line={line}/>
                                    <TableCell className='text-right tabular-nums'>{line.quantity}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{line.remaining}</TableCell>
                                    <TableCell>
                                        <Input id={arrivedId(line.id)} name={`${quantityPrefix}${line.id}`} aria-label={`Arrived now of ${line.item}`} type='text' inputMode='decimal' placeholder='0' value={value.quantities[line.id] ?? ''} onChange={(event) => change({ quantities: { ...value.quantities, [line.id]: event.target.value } }, `quantity-${line.id}`)} onKeyDown={handleArrivedKeyDown} autoComplete='off' maxLength={14} className='min-w-20'/>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!order && <TableEmptyRow colSpan={7}>Choose a purchase order first.</TableEmptyRow>}
                        </TableBody>
                    </Table>
                </div>
            </FormCard>
        </form>
    )
}
