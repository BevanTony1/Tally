import { Suspense } from 'react'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import StockForm from '@/app/components/ui/StockForm'
import { createStockEntry } from '@/app/actions/stock'
import { getLatestStockEntryId, getStockItems, verifyPageAccess } from '@/app/lib/dal'

async function NewStockEntryContent(){
    await verifyPageAccess('/stock', 'canCreate')
    const [items, latestId] = await Promise.all([getStockItems(), getLatestStockEntryId()])
    // The key starts a fresh form once an entry was added
    return <StockForm key={latestId} action={createStockEntry} items={items}/>
}

export default function NewStockEntry(){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <NewStockEntryContent/>
        </Suspense>
    )
}
