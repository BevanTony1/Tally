import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import SaleDetails from '@/app/components/ui/SaleDetails'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getSale } from '@/app/lib/dal'

async function SaleContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const sale = /^[1-9]\d{0,8}$/.test(id) ? await getSale(Number(id)) : undefined
    if(!sale) notFound()
    return <SaleDetails sale={sale}/>
}

export default function Sale({ params }: PageProps<'/sale/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <SaleContent params={params}/>
        </Suspense>
    )
}
