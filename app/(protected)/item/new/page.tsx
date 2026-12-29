import { Suspense } from 'react'
import ItemForm from '@/app/components/ui/ItemForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveItem } from '@/app/actions/items'
import { getLatestItemId, verifyPageAccess } from '@/app/lib/dal'

async function NewItemContent(){
    await verifyPageAccess('/item', 'canCreate')
    // The key starts a fresh form once an item was created
    return <ItemForm key={await getLatestItemId()} action={saveItem.bind(null, null)}/>
}

export default function NewItem(){
    return(
        <Suspense fallback={<FormSkeleton fields={7}/>}>
            <NewItemContent/>
        </Suspense>
    )
}
