'use client'
import { useAmounts } from './CurrencyProvider'
import DeleteItemButton from './DeleteItemButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ItemStock from './ItemStock'
import { stockLabel, units, type SavedItem } from '@/app/lib/item-options'
import { hasSeveralLocations, type LocationOption, type StockByLocation } from '@/app/lib/location-options'

type ItemDetailsProps = {
    item: SavedItem & { stock: StockByLocation }
    locations: LocationOption[]
    canDelete: boolean
}

// A saved item for users who can't edit it
export default function ItemDetails({ item, locations, canDelete }: ItemDetailsProps){
    const showAmount = useAmounts()
    const details = [
        { label: 'Name', text: item.name },
        { label: 'SKU', text: item.sku },
        { label: 'Unit', text: units[item.unit].label },
        { label: 'Category', text: item.category },
        { label: 'Price', text: item.price && showAmount(item.price) },
        { label: 'Stock', text: stockLabel(item.hasStock) },
        ...(item.hasStock ? [{ label: 'On hand', text: item.onHand }, { label: 'Minimum stock', text: item.minimumStock }] : []),
        { label: 'Added by', text: item.createdBy }
    ]

    return(
        <FormCard>
            <FormHeader title={`Item #${item.id}`} description='Your role can&apos;t edit this.'>{canDelete && <DeleteItemButton item={item}/>}</FormHeader>
            <dl className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                {details.map(({ label, text }) => (
                    <div key={label} className='grid content-start gap-2'>
                        <dt className='text-sm font-medium'>{label}</dt>
                        <dd className='text-sm wrap-anywhere text-muted-foreground'>{text || '-'}</dd>
                    </div>
                ))}
                <div className='col-span-full grid content-start gap-2'>
                    <dt className='text-sm font-medium'>Description</dt>
                    <dd className='text-sm whitespace-pre-wrap wrap-anywhere text-muted-foreground'>{item.description || '-'}</dd>
                </div>
            </dl>
            {item.hasStock && hasSeveralLocations(locations) && <ItemStock locations={locations} stock={item.stock} onHand={item.onHand}/>}
        </FormCard>
    )
}
