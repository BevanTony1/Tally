import { Suspense } from 'react'
import PurchaseForm from '@/app/components/ui/PurchaseForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveOrder } from '@/app/actions/purchases'
import { getLatestPurchaseOrderId, getOrderOptions, verifyPageAccess } from '@/app/lib/dal'

async function NewPurchaseContent(){
    await verifyPageAccess('/purchase', 'canCreate')
    const [{ suppliers, items }, latestId] = await Promise.all([getOrderOptions(null), getLatestPurchaseOrderId()])
    // The key starts a fresh form once an order was created
    return <PurchaseForm key={latestId} action={saveOrder.bind(null, null)} suppliers={suppliers} items={items}/>
}

export default function NewPurchase(){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewPurchaseContent/>
        </Suspense>
    )
}
