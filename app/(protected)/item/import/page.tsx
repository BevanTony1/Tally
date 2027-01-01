import { Suspense } from 'react'
import ItemImport from '@/app/components/ui/ItemImport'
import { ImportSkeleton } from '@/app/components/ui/Skeletons'
import { getLatestItemId, getLocationOptions, verifyPageAccess } from '@/app/lib/dal'

async function ImportItemsContent(){
    const { canSeeCosts } = await verifyPageAccess('/item', 'canCreate')
    const [locations, latestId] = await Promise.all([getLocationOptions(), getLatestItemId()])
    // The key starts without a file once items were imported
    return <ItemImport key={latestId} locations={locations} canSeeCosts={canSeeCosts}/>
}

export default function ImportItems(){
    return(
        <Suspense fallback={<ImportSkeleton/>}>
            <ImportItemsContent/>
        </Suspense>
    )
}
