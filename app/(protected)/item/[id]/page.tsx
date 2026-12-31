import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ItemBatches from '@/app/components/ui/ItemBatches'
import ItemDetails from '@/app/components/ui/ItemDetails'
import ItemForm from '@/app/components/ui/ItemForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveItem } from '@/app/actions/items'
import { getItem, getItemBatches, getLocationOptions, getMarginTax, verifyPageAccess } from '@/app/lib/dal'

async function EditItemContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess('/item')
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getItem(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...item } = saved
    const [locations, marginTax, batches] = await Promise.all([getLocationOptions(), getMarginTax(), getItemBatches(item.id)])
    return(
        <div className='flex flex-col gap-4'>
            {/* The key starts a fresh form once something was saved */}
            {access.canEdit ? <ItemForm key={`${item.id}-${updatedAt.getTime()}`} action={saveItem.bind(null, item.id)} item={item} locations={locations} marginTax={marginTax} canDelete={access.canDelete}/>
                : <ItemDetails item={item} locations={locations} marginTax={marginTax} canDelete={access.canDelete}/>}
            {marginTax && item.hasStock && <ItemBatches batches={batches} canEdit={access.canEdit}/>}
        </div>
    )
}

export default function EditItem({ params }: PageProps<'/item/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={7} isUpdate/>}>
            <EditItemContent params={params}/>
        </Suspense>
    )
}
