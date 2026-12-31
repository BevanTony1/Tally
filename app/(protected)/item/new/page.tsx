import { Suspense } from 'react'
import ItemForm from '@/app/components/ui/ItemForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveItem } from '@/app/actions/items'
import { getLatestItemId, getLocationOptions, getMarginTax, verifyPageAccess } from '@/app/lib/dal'

async function NewItemContent(){
    await verifyPageAccess('/item', 'canCreate')
    const [locations, latestId, marginTax] = await Promise.all([getLocationOptions(), getLatestItemId(), getMarginTax()])
    // The key starts a fresh form once an item was created
    return <ItemForm key={latestId} action={saveItem.bind(null, null)} locations={locations} marginTax={marginTax}/>
}

export default function NewItem(){
    return(
        <Suspense fallback={<FormSkeleton fields={7}/>}>
            <NewItemContent/>
        </Suspense>
    )
}
