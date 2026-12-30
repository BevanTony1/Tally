import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ReturnDetails from '@/app/components/ui/ReturnDetails'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getLocationOptions, getPageAccess, getReturn } from '@/app/lib/dal'
import { hasSeveralLocations } from '@/app/lib/location-options'

async function ReturnContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const found = /^[1-9]\d{0,8}$/.test(id) ? await getReturn(Number(id)) : undefined
    if(!found) notFound()
    const [locations, saleAccess] = await Promise.all([getLocationOptions(), getPageAccess('/sale')])
    return <ReturnDetails details={found} showLocation={hasSeveralLocations(locations)} canOpenSale={saleAccess !== null}/>
}

export default function Return({ params }: PageProps<'/return/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={6}/>}>
            <ReturnContent params={params}/>
        </Suspense>
    )
}
