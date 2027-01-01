import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ReceiptDetails from '@/app/components/ui/ReceiptDetails'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getLocationOptions, getPageAccess, getReceipt, getReceiptBill } from '@/app/lib/dal'
import { billRoute } from '@/app/lib/bill-options'
import { hasSeveralLocations } from '@/app/lib/location-options'

async function ReceiptContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const receipt = /^[1-9]\d{0,8}$/.test(id) ? await getReceipt(Number(id)) : undefined
    if(!receipt) notFound()
    const [locations, billId, billAccess] = await Promise.all([getLocationOptions(), getReceiptBill(receipt.id), getPageAccess(billRoute)])
    return <ReceiptDetails receipt={receipt} showLocation={hasSeveralLocations(locations)} billId={billId} canAddBill={billAccess?.canCreate ?? false}/>
}

export default function Receipt({ params }: PageProps<'/receiving/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <ReceiptContent params={params}/>
        </Suspense>
    )
}
