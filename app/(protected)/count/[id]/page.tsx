import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import CountView from '@/app/components/ui/CountView'
import { ListSkeleton } from '@/app/components/ui/Skeletons'
import { countRoute } from '@/app/lib/count-options'
import { getCount, verifyPageAccess } from '@/app/lib/dal'

async function CountContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(countRoute)
    const { id } = await params
    const count = /^[1-9]\d{0,8}$/.test(id) ? await getCount(Number(id)) : undefined
    if(!count) notFound()
    // The items are loaded there, and again after every change
    return <CountView key={count.id} countId={count.id} access={access}/>
}

export default function StockCount({ params }: PageProps<'/count/[id]'>){
    return(
        <Suspense fallback={<ListSkeleton label='Loading stock count' columns={['Item', 'Counted', 'Difference', 'Expected', 'Counted by']}/>}>
            <CountContent params={params}/>
        </Suspense>
    )
}
