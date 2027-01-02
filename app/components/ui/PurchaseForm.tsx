'use client'
import { useActionState, useState } from 'react'
import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAmounts } from './CurrencyProvider'
import DatePicker from './DatePicker'
import DeleteOrderButton from './DeleteOrderButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ItemPicker from './ItemPicker'
import RecordPicker from './RecordPicker'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UndoResetButtons from './UndoResetButtons'
import UnitSelect from './UnitSelect'
import { placeOrder, type OrderFormState } from '@/app/actions/purchases'
import type { ItemBarcode } from '@/app/lib/barcode-options'
import { units, type Unit } from '@/app/lib/item-options'
import { lineAmount, orderTotal, type OrderLineValues, type OrderValues } from '@/app/lib/purchase-options'
import { ownSize, sizeText } from '@/app/lib/unit-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'
import { useOrderStatus } from '@/hooks/use-order-status'
import { useToday } from '@/hooks/use-today'

const emptyLine: OrderLineValues = { itemId: '', unit: '', quantity: '', cost: '' }

type PurchaseFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: OrderFormState, formData: FormData) => Promise<OrderFormState>
    suppliers: { id: number, name: string }[]
    items: { id: number, name: string, sku: string, barcodes: ItemBarcode[], unit: Unit, units: { unit: Unit, size: string }[] }[]
    // The saved draft, or nothing when creating one
    // savedSizes is how many were in each unit when it was saved, which is what receiving uses
    // needsApproval is about what was saved, and rejectionReason is empty unless it was sent back
    order?: OrderValues & { id: number, supplier: string, needsApproval: boolean, rejectionReason: string, savedSizes: { itemId: string, unit: string, size: string }[] }
    canDelete?: boolean
}

export default function PurchaseForm({ action: saveAction, suppliers, items, order, canDelete }: PurchaseFormProps){
    const showAmount = useAmounts()
    const [data, action, isPending] = useActionState(saveAction, null)
    const { isPending: isPlacing, changeStatus } = useOrderStatus()
    const isBusy = isPending || isPlacing
    const today = useToday()
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<OrderValues>({
        saved: {
            supplierId: order?.supplierId ?? '',
            orderDate: order?.orderDate ?? '',
            expectedDate: order?.expectedDate ?? '',
            notes: order?.notes ?? '',
            lines: order?.lines ?? [emptyLine]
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

    const changeLine = (index: number, changes: Partial<OrderLineValues>, typingIn?: string) => (
        change({ lines: value.lines.map((line, other) => other === index ? { ...line, ...changes } : line) }, typingIn && `${typingIn}-${index}`)
    )
    const getSizes = (line: OrderLineValues) => {
        const item = items.find((item) => String(item.id) === line.itemId)
        const unit = line.unit || item?.unit
        const current = item && (unit === item.unit ? ownSize : item.units.find((other) => other.unit === unit)?.size)
        const saved = order?.savedSizes.find((other) => other.itemId === line.itemId && other.unit === line.unit)?.size
        return { current, saved, isOutdated: current !== undefined && saved !== undefined && current !== saved }
    }
    // Saving takes the sizes of today, so that is useful without changing anything in the form
    const hasOutdatedSize = value.lines.some((line) => getSizes(line).isOutdated)
    const errorText = (key: keyof OrderValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='lines' value={JSON.stringify(value.lines)}/>
            <FormCard>
                <FormHeader
                  title={order ? `Purchase order #${order.id}` : 'New purchase order'}
                  description={order ? `Draft for ${order.supplier}, not placed yet.${order.needsApproval ? ' It needs approval, because of what it costs.' : ''}` : 'Starts as a draft, so you can still change it.'}
                  isUpdated={Boolean(order) && isChanged}
                >
                    <ButtonGroup aria-label='Purchase order actions'>
                        {order && (
                            <>
                                {canDelete && <DeleteOrderButton orderId={order.id} disabled={isBusy}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isBusy} canReset={isChanged && !isBusy} onUndo={undo} onReset={handleReset}/>
                                {/* Places what was saved, so changes have to be saved first */}
                                <Button type='button' variant='outline' disabled={isBusy || isChanged} onClick={() => changeStatus(() => placeOrder(order.id))}>{order.needsApproval ? 'Send for approval' : 'Place order'}</Button>
                            </>
                        )}
                        {/* A saved order can only be saved again once something changed, here or in the units of its items */}
                        <Button type='submit' disabled={isBusy || (Boolean(order) && !isChanged && !hasOutdatedSize)}>{order ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                {order?.rejectionReason && <p className='text-sm whitespace-pre-wrap wrap-anywhere'><span className='font-medium'>Rejected because:</span> {order.rejectionReason}</p>}
                {/* Placing the order replaces this form, so anything changed meanwhile would be lost */}
                <div inert={isPlacing} className='contents'>
                    <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                        <div className='col-span-full grid content-start gap-2'>
                            <Label htmlFor='order-supplier'>Supplier</Label>
                            <RecordPicker id='order-supplier' name='supplierId' records={suppliers} getLabel={(supplier) => supplier.name} value={value.supplierId} onChange={(supplierId) => change({ supplierId })} placeholder='Search suppliers' emptyMessage='No suppliers yet. Add one on the Suppliers page.'/>
                            {errorText('supplierId')}
                        </div>
                        <div className='grid content-start gap-2'>
                            <Label id='order-date-label' htmlFor='order-date'>Order date</Label>
                            <DatePicker id='order-date' name='orderDate' labelId='order-date-label' value={value.orderDate || today || ''} onChange={(orderDate) => change({ orderDate })}/>
                            {errorText('orderDate')}
                        </div>
                        <div className='grid content-start gap-2'>
                            <Label id='order-expected-date-label' htmlFor='order-expected-date'>Expected date</Label>
                            <DatePicker id='order-expected-date' name='expectedDate' labelId='order-expected-date-label' value={value.expectedDate} onChange={(expectedDate) => change({ expectedDate })}/>
                            {errorText('expectedDate')}
                        </div>
                    </div>
                    <div className='grid gap-3'>
                        <div className='flex flex-wrap items-center justify-between gap-4'>
                            <h2 className='text-sm font-medium'>Items</h2>
                            <Button type='button' variant='outline' onClick={() => change({ lines: [...value.lines, emptyLine] })}><RiAddLine/> Add item</Button>
                        </div>
                        {errorText('lines')}
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableIndexHead/>
                                    <TableHead>Item</TableHead>
                                    <TableHead>Unit</TableHead>
                                    <TableHead className='w-32'>Quantity</TableHead>
                                    <TableHead className='w-36'>Cost per unit</TableHead>
                                    <TableHead className='w-32 text-right'>Amount</TableHead>
                                    <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {value.lines.map((line, index) => {
                                    const item = items.find((item) => String(item.id) === line.itemId)
                                    const unit = (line.unit || item?.unit) as Unit | undefined
                                    // The one of the line stays when it was removed from the item meanwhile
                                    const options = item && unit ? [...new Set([item.unit, ...item.units.map((other) => other.unit), unit])] : []
                                    const { current, saved, isOutdated } = getSizes(line)
                                    const size = saved ?? current
                                    return(
                                        <TableRow key={index}>
                                            <TableIndexCell index={index}/>
                                            <TableCell className='min-w-64'><ItemPicker aria-label={`Item on line ${index + 1}`} items={items} value={line.itemId} onChange={(itemId, unit) => changeLine(index, { itemId, unit: unit ?? '' })}/></TableCell>
                                            <TableCell className='min-w-32'>
                                                {item && unit && (options.length > 1 ? <UnitSelect aria-label={`Unit on line ${index + 1}`} options={options} value={unit} onChange={(unit) => changeLine(index, { unit: unit === item.unit ? '' : unit })}/> : units[unit].label)}
                                                {item && size && sizeText(size, item.unit) && <span className='mt-1 block text-xs text-muted-foreground'>{sizeText(size, item.unit)}</span>}
                                                {item && current && isOutdated && <span className='mt-1 block text-xs whitespace-normal text-red-500'>Now {current} {units[item.unit].label}. Press Save to use that.</span>}
                                            </TableCell>
                                            <TableCell><Input aria-label={`Quantity on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0' value={line.quantity} onChange={(event) => changeLine(index, { quantity: event.target.value }, 'quantity')} autoComplete='off' maxLength={14} className='min-w-20'/></TableCell>
                                            <TableCell><Input aria-label={`Cost per unit on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0.00' value={line.cost} onChange={(event) => changeLine(index, { cost: event.target.value }, 'cost')} autoComplete='off' maxLength={13} className='min-w-24'/></TableCell>
                                            <TableCell className='text-right tabular-nums'>{lineAmount(line) && showAmount(lineAmount(line))}</TableCell>
                                            <TableCell>
                                                <Button type='button' size='sm' variant='ghost' disabled={value.lines.length === 1} onClick={() => change({ lines: value.lines.filter((_, other) => other !== index) })} aria-label={`Remove line ${index + 1}`}><RiCloseLine/></Button>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                            <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={5}>Total</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(orderTotal(value.lines))}</TableCell>
                                    <TableCell/>
                                </TableRow>
                            </TableFooter>
                        </Table>
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='order-notes'>Notes</Label>
                        <Textarea id='order-notes' name='notes' placeholder='Anything the supplier or your team should know' value={value.notes} onChange={(event) => change({ notes: event.target.value }, 'notes')} maxLength={5000} rows={3}/>
                        {errorText('notes')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
