import DeleteItemButton from './DeleteItemButton'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { stockLabel, units, type ItemValues } from '@/app/lib/item-options'

type ItemDetailsProps = {
    item: Omit<ItemValues, 'price'> & { id: number, price: string | null, createdBy: string | null }
    canDelete: boolean
}

// A saved item for users who can't edit it
export default function ItemDetails({ item, canDelete }: ItemDetailsProps){
    const details = [
        { label: 'Name', text: item.name },
        { label: 'SKU', text: item.sku },
        { label: 'Unit', text: units[item.unit].label },
        { label: 'Category', text: item.category },
        { label: 'Price', text: item.price },
        { label: 'Stock', text: stockLabel(item.hasStock) },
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
        </FormCard>
    )
}
