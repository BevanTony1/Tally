'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ItemPicker from './ItemPicker'
import LocationField from './LocationField'
import type { StockEntryValues, StockFormState } from '@/app/actions/stock'
import type { ItemBarcode } from '@/app/lib/barcode-options'
import { units, type Unit } from '@/app/lib/item-options'
import { hasSeveralLocations, type LocationOption, type StockByLocation } from '@/app/lib/location-options'
import { newStockEntryTypeNames, stockEntryTypes } from '@/app/lib/stock-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

const typeItems = newStockEntryTypeNames.map((name) => ({ value: name, label: stockEntryTypes[name].label }))

type StockFormProps = {
    action: (prevState: StockFormState, formData: FormData) => Promise<StockFormState>
    items: { id: number, name: string, sku: string, barcodes: ItemBarcode[], unit: Unit, onHand: string, stock: StockByLocation }[]
    locations: LocationOption[]
}

// Only creates, because entries are never changed
export default function StockForm({ action: saveAction, items, locations }: StockFormProps){
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, change } = useFormHistory<StockEntryValues>({
        saved: { type: 'in', itemId: '', locationId: '', quantity: '', date: '', reason: '' },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })
    const item = items.find((item) => String(item.id) === value.itemId)
    const showLocation = hasSeveralLocations(locations)
    // At the chosen location, or everywhere until there is one
    const onHand = item && (showLocation && value.locationId !== '' ? item.stock[value.locationId] ?? '0' : item.onHand)

    const errorText = (key: keyof StockEntryValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key][0]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title='New stock entry' description='This can&apos;t be changed later. Fix a mistake with a new entry.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='stock-item'>Item</Label>
                        <ItemPicker id='stock-item' name='itemId' items={items} value={value.itemId} onChange={(itemId) => change({ itemId })}/>
                        {item && <p className='text-sm text-muted-foreground'>{onHand} on hand{showLocation && (value.locationId === '' ? ' in total' : ' there')}, counted in: {units[item.unit].label}</p>}
                        {errorText('itemId')}
                    </div>
                    {showLocation && <LocationField id='stock-location' name='locationId' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>{errorText('locationId')}</LocationField>}
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='stock-type'>Type</Label>
                        <Select name='type' items={typeItems} value={value.type} onValueChange={(type) => type && change({ type })}>
                            <SelectTrigger id='stock-type' className='w-full'>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {typeItems.map((type) => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {errorText('type')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='stock-quantity'>Quantity</Label>
                        <Input id='stock-quantity' name='quantity' type='text' inputMode='decimal' placeholder='0' value={value.quantity} onChange={(event) => change({ quantity: event.target.value }, 'quantity')} autoComplete='off' maxLength={14} required/>
                        {errorText('quantity')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label id='stock-date-label' htmlFor='stock-date'>Date</Label>
                        <DatePicker id='stock-date' name='date' labelId='stock-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='stock-reason'>Reason</Label>
                        <Input id='stock-reason' name='reason' type='text' placeholder='Damaged, found in the back, used in the office...' value={value.reason} onChange={(event) => change({ reason: event.target.value }, 'reason')} maxLength={255} required/>
                        {errorText('reason')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
