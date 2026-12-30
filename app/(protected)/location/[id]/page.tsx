import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import DeleteLocationButton from '@/app/components/ui/DeleteLocationButton'
import DetailList from '@/app/components/ui/DetailList'
import FormCard from '@/app/components/ui/FormCard'
import FormHeader from '@/app/components/ui/FormHeader'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import LocationForm from '@/app/components/ui/LocationForm'
import { saveLocation } from '@/app/actions/locations'
import { getLocation, verifyPageAccess } from '@/app/lib/dal'

async function EditLocationContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess('/location')
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getLocation(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...location } = saved
    if(!access.canEdit){
        return(
            <FormCard>
                <FormHeader title={`Location #${location.id}`} description='Your role can&apos;t edit this.'>{access.canDelete && <DeleteLocationButton location={location}/>}</FormHeader>
                <DetailList details={[
                    { label: 'Name', text: location.name },
                    { label: 'Address', text: location.address },
                    { label: 'Added by', text: location.createdBy }
                ]}/>
            </FormCard>
        )
    }
    // The key starts a fresh form once something was saved
    return <LocationForm key={`${location.id}-${updatedAt.getTime()}`} action={saveLocation.bind(null, location.id)} location={location} canDelete={access.canDelete}/>
}

export default function EditLocation({ params }: PageProps<'/location/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={2} isUpdate/>}>
            <EditLocationContent params={params}/>
        </Suspense>
    )
}
