'use client'
import { useActionState } from 'react'
import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ItemPicker from './ItemPicker'
import LocationField from './LocationField'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import type { TransferFormState } from '@/app/actions/transfers'
import type { ItemBarcode } from '@/app/lib/barcode-options'
import { units, type Unit } from '@/app/lib/item-options'
import type { LocationOption, StockByLocation } from '@/app/lib/location-options'
import type { TransferLineValues, TransferValues } from '@/app/lib/transfer-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

const emptyLine: TransferLineValues = { itemId: '', quantity: '' }

type TransferFormProps = {
    action: (prevState: TransferFormState, formData: FormData) => Promise<TransferFormState>
    locations: LocationOption[]
    items: { id: number, name: string, sku: string, barcodes: ItemBarcode[], unit: Unit, stock: StockByLocation }[]
}

// Only creates, because what was moved is history
export default function TransferForm({ action: saveAction, locations, items }: TransferFormProps){
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<TransferValues>({
        saved: { fromId: '', toId: '', date: '', note: '', lines: [emptyLine] },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })

    const changeLine = (index: number, changes: Partial<TransferLineValues>, typingIn?: string) => (
        change({ lines: value.lines.map((line, other) => other === index ? { ...line, ...changes } : line) }, typingIn && `${typingIn}-${index}`)
    )
    const errorText = (key: keyof TransferValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='lines' value={JSON.stringify(value.lines)}/>
            <FormCard>
                <FormHeader title='New stock transfer' description='Moves the stock right away. This can&apos;t be changed later, move it back to fix a mistake.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <LocationField id='transfer-from' name='fromId' label='From' locations={locations} value={value.fromId} onChange={(fromId) => change({ fromId })}>{errorText('fromId')}</LocationField>
                    <LocationField id='transfer-to' name='toId' label='To' locations={locations} value={value.toId} onChange={(toId) => change({ toId })}>{errorText('toId')}</LocationField>
                    <div className='grid content-start gap-2'>
                        <Label id='transfer-date-label' htmlFor='transfer-date'>Date</Label>
                        <DatePicker id='transfer-date' name='date' labelId='transfer-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='transfer-note'>Note</Label>
                        <Input id='transfer-note' name='note' type='text' placeholder='Who brings it, or why' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} autoComplete='off' maxLength={255}/>
                        {errorText('note')}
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
                                <TableHead className='text-right'>On hand there</TableHead>
                                <TableHead className='w-36'>Quantity</TableHead>
                                <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {value.lines.map((line, index) => {
                                const item = items.find((item) => String(item.id) === line.itemId)
                                return(
                                    <TableRow key={index}>
                                        <TableIndexCell index={index}/>
                                        <TableCell className='min-w-64'><ItemPicker aria-label={`Item on line ${index + 1}`} items={items} value={line.itemId} onChange={(itemId) => changeLine(index, { itemId })}/></TableCell>
                                        <TableCell>{item && units[item.unit].label}</TableCell>
                                        <TableCell className='text-right tabular-nums'>{item && value.fromId !== '' && (item.stock[value.fromId] ?? '0')}</TableCell>
                                        <TableCell><Input aria-label={`Quantity on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0' value={line.quantity} onChange={(event) => changeLine(index, { quantity: event.target.value }, 'quantity')} autoComplete='off' maxLength={14} className='min-w-20'/></TableCell>
                                        <TableCell>
                                            <Button type='button' size='sm' variant='ghost' disabled={value.lines.length === 1} onClick={() => change({ lines: value.lines.filter((_, other) => other !== index) })} aria-label={`Remove line ${index + 1}`}><RiCloseLine/></Button>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </div>
            </FormCard>
        </form>
    )
}
