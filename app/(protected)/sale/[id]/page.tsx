import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import SaleDetails from '@/app/components/ui/SaleDetails'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getLocationOptions, getPageAccess, getSale } from '@/app/lib/dal'
import { invoiceRoute } from '@/app/lib/invoice-options'
import { hasSeveralLocations } from '@/app/lib/location-options'
import { returnRoute } from '@/app/lib/return-options'

async function SaleContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const sale = /^[1-9]\d{0,8}$/.test(id) ? await getSale(Number(id)) : undefined
    if(!sale) notFound()
    const [locations, returnAccess, invoiceAccess] = await Promise.all([getLocationOptions(), getPageAccess(returnRoute), getPageAccess(invoiceRoute)])
    return <SaleDetails sale={sale} showLocation={hasSeveralLocations(locations)} canOpenReturns={returnAccess !== null} canReturn={returnAccess?.canCreate ?? false} canOpenInvoices={invoiceAccess !== null}/>
}

export default function Sale({ params }: PageProps<'/sale/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <SaleContent params={params}/>
        </Suspense>
    )
}
