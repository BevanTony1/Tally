import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ReceiptDetails from '@/app/components/ui/ReceiptDetails'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getLocationOptions, getReceipt } from '@/app/lib/dal'
import { hasSeveralLocations } from '@/app/lib/location-options'

async function ReceiptContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const receipt = /^[1-9]\d{0,8}$/.test(id) ? await getReceipt(Number(id)) : undefined
    if(!receipt) notFound()
    return <ReceiptDetails receipt={receipt} showLocation={hasSeveralLocations(await getLocationOptions())}/>
}

export default function Receipt({ params }: PageProps<'/receiving/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <ReceiptContent params={params}/>
        </Suspense>
    )
}
