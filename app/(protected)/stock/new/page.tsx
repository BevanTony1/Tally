import { Suspense } from 'react'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import StockForm from '@/app/components/ui/StockForm'
import { createStockEntry } from '@/app/actions/stock'
import { getLatestStockEntryId, getLocationOptions, getStockItems, verifyPageAccess } from '@/app/lib/dal'

async function NewStockEntryContent(){
    await verifyPageAccess('/stock', 'canCreate')
    const [items, locations, latestId] = await Promise.all([getStockItems('/stock'), getLocationOptions(), getLatestStockEntryId()])
    // The key starts a fresh form once an entry was added
    return <StockForm key={latestId} action={createStockEntry} items={items} locations={locations}/>
}

export default function NewStockEntry(){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <NewStockEntryContent/>
        </Suspense>
    )
}
