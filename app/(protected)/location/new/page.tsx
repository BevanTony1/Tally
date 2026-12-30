import { Suspense } from 'react'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import LocationForm from '@/app/components/ui/LocationForm'
import { saveLocation } from '@/app/actions/locations'
import { getLatestLocationId, verifyPageAccess } from '@/app/lib/dal'

async function NewLocationContent(){
    await verifyPageAccess('/location', 'canCreate')
    // The key starts a fresh form once a location was created
    return <LocationForm key={await getLatestLocationId()} action={saveLocation.bind(null, null)}/>
}

export default function NewLocation(){
    return(
        <Suspense fallback={<FormSkeleton fields={2}/>}>
            <NewLocationContent/>
        </Suspense>
    )
}
