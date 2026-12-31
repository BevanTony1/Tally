import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import CountForm from '@/app/components/ui/CountForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { startCount } from '@/app/actions/counts'
import { countRoute } from '@/app/lib/count-options'
import { getCountCategories, getLatestCountId, getLocationOptions, verifyPageAccess } from '@/app/lib/dal'

async function NewCountContent(){
    await verifyPageAccess(countRoute, 'canCreate')
    const [locations, categories, latestId] = await Promise.all([getLocationOptions(), getCountCategories(), getLatestCountId()])
    // The key starts a fresh form once a count was started
    return <CountForm key={latestId} action={startCount} locations={locations} categories={categories} countKey={randomUUID()}/>
}

export default function NewCount(){
    return(
        <Suspense fallback={<FormSkeleton fields={2}/>}>
            <NewCountContent/>
        </Suspense>
    )
}
