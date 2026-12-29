import { Suspense } from 'react'
import ReceiptForm from '@/app/components/ui/ReceiptForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createReceipt } from '@/app/actions/receiving'
import { getLatestReceiptId, getOpenOrders, verifyPageAccess } from '@/app/lib/dal'

async function NewReceiptContent({ searchParams }: { searchParams: PageProps<'/receiving/new'>['searchParams'] }){
    await verifyPageAccess('/receiving', 'canCreate')
    const [orders, latestId, { order }] = await Promise.all([getOpenOrders(), getLatestReceiptId(), searchParams])
    // The key starts a fresh form once something was received, or for another order
    return <ReceiptForm key={`${latestId}-${order}`} action={createReceipt} orders={orders} orderId={Number(order)}/>
}

export default function NewReceipt({ searchParams }: PageProps<'/receiving/new'>){
    return(
        <Suspense fallback={<FormSkeleton fields={3}/>}>
            <NewReceiptContent searchParams={searchParams}/>
        </Suspense>
    )
}
