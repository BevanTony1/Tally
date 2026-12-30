import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import TransferDetails from '@/app/components/ui/TransferDetails'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getTransfer } from '@/app/lib/dal'

async function TransferContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const transfer = /^[1-9]\d{0,8}$/.test(id) ? await getTransfer(Number(id)) : undefined
    if(!transfer) notFound()
    return <TransferDetails transfer={transfer}/>
}

export default function Transfer({ params }: PageProps<'/transfer/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <TransferContent params={params}/>
        </Suspense>
    )
}
