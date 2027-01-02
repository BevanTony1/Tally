'use client'
import { useActionState, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import DeleteItemButton from './DeleteItemButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import InfoTip from './InfoTip'
import ItemBarcodes from './ItemBarcodes'
import ItemStock from './ItemStock'
import ItemUnits from './ItemUnits'
import LocationField from './LocationField'
import UndoResetButtons from './UndoResetButtons'
import { useAmounts } from './CurrencyProvider'
import type { ItemFormState } from '@/app/actions/items'
import { calculateMargin, marginText, type MarginTax } from '@/app/lib/cost-options'
import { defaultUnit, unitNames, units, type ItemValues, type SavedItem } from '@/app/lib/item-options'
import { hasSeveralLocations, type LocationOption, type StockByLocation } from '@/app/lib/location-options'
import type { ItemBarcode } from '@/app/lib/barcode-options'
import type { ItemUnit } from '@/app/lib/unit-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

const unitItems = unitNames.map((name) => ({ value: name, label: units[name].label }))

// The tab with the first problem, or nothing when no field was rejected
function findProblemTab(state: ItemFormState){
    const { units: unitsErrors, barcodes: barcodesErrors, ...detailErrors } = state?.errors ?? {}
    if(Object.keys(detailErrors).length > 0) return 'details'
    return unitsErrors ? 'units' : barcodesErrors && 'barcodes'
}

type ItemFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: ItemFormState, formData: FormData) => Promise<ItemFormState>
    // The saved item, or nothing when creating one
    item?: SavedItem & { units: ItemUnit[], barcodes: ItemBarcode[], stock: StockByLocation }
    locations: LocationOption[]
    // Null for someone who can't see costs
    marginTax: MarginTax
    canDelete?: boolean
}

export default function ItemForm({ action: saveAction, item, locations, marginTax, canDelete }: ItemFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const [tab, setTab] = useState<string>(findProblemTab(data) ?? 'details')
    const today = useToday()
    const showAmount = useAmounts()
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<ItemValues>({
        saved: {
            name: item?.name ?? '',
            sku: item?.sku ?? '',
            unit: item?.unit ?? defaultUnit,
            units: item?.units.map((unit) => ({ ...unit, price: unit.price ?? '' })) ?? [],
            barcodes: item?.barcodes.map(({ code, unit }) => ({ code, unit: unit ?? '' })) ?? [],
            category: item?.category ?? '',
            price: item?.price ?? '',
            cost: item?.cost ?? '',
            shownCost: item?.cost ?? '',
            hasStock: item?.hasStock ?? true,
            minimumStock: item?.minimumStock ?? '',
            openingStock: '',
            locationId: '',
            description: item?.description ?? ''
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

    // When the server rejects the form, open the tab with the problem
    const [handledData, setHandledData] = useState(data)
    if(data !== handledData){
        setHandledData(data)
        const problemTab = findProblemTab(data)
        if(problemTab) setTab(problemTab)
    }

    // The browser can't point at an empty required field on a hidden tab, so show that tab first
    const showInvalidField = () => {
        if(tab !== 'details') flushSync(() => setTab('details'))
    }

    const margin = calculateMargin(value.price, value.cost, marginTax)
    const showLocation = !item && value.hasStock && hasSeveralLocations(locations)
    const errorText = (key: keyof ItemValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key][0]}</p>

    const description = item && [item.name, item.hasStock && `${item.onHand} on hand`, item.createdBy && `added by ${item.createdBy}`].filter(Boolean).join(', ')

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()} onInvalidCapture={showInvalidField}>
            <FormCard>
                <FormHeader
                  title={item ? `Item #${item.id}` : value.name.trim() || 'New item'}
                  description={description}
                  isUpdated={Boolean(item) && isChanged}
                >
                    <ButtonGroup aria-label='Item actions'>
                        {item && (
                            <>
                                {canDelete && <DeleteItemButton item={item} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved item can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(item) && !isChanged)}>{item ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                {/* The field is gone when the other locations were deleted meanwhile */}
                {!showLocation && errorText('locationId')}
                <Tabs value={tab} onValueChange={setTab} className='gap-6'>
                    <TabsList activateOnFocus>
                        <TabsTrigger value='details'>Details</TabsTrigger>
                        <TabsTrigger value='units'>Other units</TabsTrigger>
                        <TabsTrigger value='barcodes'>Barcodes</TabsTrigger>
                    </TabsList>
                    {/* All tabs stay mounted, so everything is submitted together */}
                    <TabsContent value='details' keepMounted className='grid gap-6'>
                        <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                            <div className='grid content-start gap-2'>
                                <Label htmlFor='item-name'>Name</Label>
                                <Input id='item-name' name='name' type='text' placeholder='A4 paper' value={value.name} onChange={(event) => change({ name: event.target.value }, 'name')} autoComplete='off' maxLength={255} required/>
                                {errorText('name')}
                            </div>
                            <div className='grid content-start gap-2'>
                                <Label htmlFor='item-sku'>SKU</Label>
                                <Input id='item-sku' name='sku' type='text' placeholder='PAPER-A4' value={value.sku} onChange={(event) => change({ sku: event.target.value }, 'sku')} autoComplete='off' maxLength={64} required/>
                                {errorText('sku')}
                            </div>
                            <div className='grid content-start gap-2'>
                                <Label htmlFor='item-unit'>Unit</Label>
                                <Select name='unit' items={unitItems} value={value.unit} onValueChange={(unit) => unit && change({ unit })}>
                                    <SelectTrigger id='item-unit' className='w-full'>
                                        <SelectValue/>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {unitItems.map((unit) => <SelectItem key={unit.value} value={unit.value}>{unit.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                {errorText('unit')}
                            </div>
                            <div className='grid content-start gap-2'>
                                <Label htmlFor='item-category'>Category</Label>
                                <Input id='item-category' name='category' type='text' placeholder='Office supplies' value={value.category} onChange={(event) => change({ category: event.target.value }, 'category')} maxLength={255}/>
                                {errorText('category')}
                            </div>
                            <div className='grid content-start gap-2'>
                                <Label htmlFor='item-price'>Price per unit</Label>
                                <Input id='item-price' name='price' type='text' inputMode='decimal' placeholder='0.00' value={value.price} onChange={(event) => change({ price: event.target.value }, 'price')} autoComplete='off' maxLength={13}/>
                                {errorText('price')}
                            </div>
                            {marginTax && (
                                <div className='grid content-start gap-2'>
                                    <div className='flex h-3.5 items-center gap-2'>
                                        <Label htmlFor='item-cost'>Cost per unit</Label>
                                        <InfoTip label='Cost per unit' text='What you pay for one. Each delivery updates it. Changing it counts for what comes in from then on, and for stock that had no cost yet.'/>
                                    </div>
                                    <Input id='item-cost' name='cost' type='text' inputMode='decimal' placeholder='Not known' value={value.cost} onChange={(event) => change({ cost: event.target.value }, 'cost')} autoComplete='off' maxLength={13} aria-describedby='item-margin'/>
                                    <input type='hidden' name='shownCost' value={value.shownCost}/>
                                    {errorText('cost')}
                                    <p id='item-margin' aria-live='polite' className={cn('text-sm', margin?.isLoss ? 'text-red-500' : 'text-muted-foreground')}>
                                        {margin && `${margin.isLoss ? 'Below the cost: ' : 'Margin '}${marginText(margin, showAmount)}${marginTax.mode === 'included' ? ', without tax' : ''}`}
                                    </p>
                                </div>
                            )}
                            {/* With two columns, the padding puts it next to the price input instead of the label above that */}
                            <div className='grid content-start gap-2 lg:pt-5.5'>
                                <div className='flex h-9 items-center gap-2'>
                                    <Checkbox id='item-has-stock' name='hasStock' checked={value.hasStock} onCheckedChange={(hasStock) => change({ hasStock })}/>
                                    <Label htmlFor='item-has-stock'>Has stock</Label>
                                    <InfoTip label='Has stock' text='Leave this off for things you don&apos;t keep, like services.'/>
                                </div>
                                {errorText('hasStock')}
                            </div>
                            {value.hasStock && (
                                <div className='grid content-start gap-2'>
                                    <div className='flex h-3.5 items-center gap-2'>
                                        <Label htmlFor='item-minimum-stock'>Minimum stock</Label>
                                        <InfoTip label='Minimum stock' text='With less than this, in all locations together, the item is on the Low Stock page. Leave this empty for no warning.'/>
                                    </div>
                                    <Input id='item-minimum-stock' name='minimumStock' type='text' inputMode='decimal' placeholder='No minimum' value={value.minimumStock} onChange={(event) => change({ minimumStock: event.target.value }, 'minimumStock')} autoComplete='off' maxLength={14}/>
                                    {errorText('minimumStock')}
                                </div>
                            )}
                            {!item && value.hasStock && (
                                <div className='grid content-start gap-2'>
                                    <div className='flex h-3.5 items-center gap-2'>
                                        <Label htmlFor='item-opening-stock'>Opening stock</Label>
                                        <InfoTip label='Opening stock' text='How many you have now. Leave this empty for none. Later changes go in Stock Entries.'/>
                                    </div>
                                    <Input id='item-opening-stock' name='openingStock' type='text' inputMode='decimal' placeholder='0' value={value.openingStock} onChange={(event) => change({ openingStock: event.target.value }, 'openingStock')} autoComplete='off' maxLength={14}/>
                                    <input type='hidden' name='today' value={today ?? ''}/>
                                    {errorText('openingStock')}
                                </div>
                            )}
                            {showLocation && <LocationField id='item-location' name='locationId' label='Opening stock at' locations={locations} value={value.locationId} onChange={(locationId) => change({ locationId })}>{errorText('locationId')}</LocationField>}
                            <div className='col-span-full grid content-start gap-2'>
                                <Label htmlFor='item-description'>Description</Label>
                                <Textarea id='item-description' name='description' placeholder='Add more details' value={value.description} onChange={(event) => change({ description: event.target.value }, 'description')} maxLength={5000} rows={5}/>
                                {errorText('description')}
                            </div>
                        </div>
                        {item?.hasStock && hasSeveralLocations(locations) && <ItemStock locations={locations} stock={item.stock} onHand={item.onHand}/>}
                    </TabsContent>
                    <TabsContent value='units' keepMounted>
                        <ItemUnits ownUnit={value.unit} value={value.units} onChange={(units, typingIn) => change({ units }, typingIn)} error={errorText('units')}/>
                    </TabsContent>
                    <TabsContent value='barcodes' keepMounted>
                        <ItemBarcodes ownUnit={value.unit} otherUnits={value.units.map(({ unit }) => unit)} value={value.barcodes} onChange={(barcodes, typingIn) => change({ barcodes }, typingIn)} error={errorText('barcodes')}/>
                    </TabsContent>
                </Tabs>
            </FormCard>
        </form>
    )
}
