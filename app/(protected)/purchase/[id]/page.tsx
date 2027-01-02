import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import PurchaseDetails from '@/app/components/ui/PurchaseDetails'
import PurchaseForm from '@/app/components/ui/PurchaseForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveOrder } from '@/app/actions/purchases'
import { getOrderOptions, getPageAccess, getPurchaseOrder, verifyPageAccess } from '@/app/lib/dal'

async function PurchaseContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess('/purchase')
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getPurchaseOrder(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...order } = saved
    if(order.status !== 'draft' || !access.canEdit){
        return <PurchaseDetails order={order} canEdit={access.canEdit} canDelete={access.canDelete} canReceive={(await getPageAccess('/receiving'))?.canCreate ?? false}/>
    }

    const { suppliers, items } = await getOrderOptions(order.id)
    const draft = {
        id: order.id,
        supplier: order.supplier,
        supplierId: String(order.supplierId),
        orderDate: order.orderDate,
        expectedDate: order.expectedDate ?? '',
        notes: order.notes,
        needsApproval: order.needsApproval,
        rejectionReason: order.rejectionReason,
        lines: order.lines.map(({ itemId, orderedUnit, quantity, cost }) => ({ itemId: String(itemId), unit: orderedUnit ?? '', quantity, cost })),
        savedSizes: order.lines.map(({ itemId, orderedUnit, unitSize }) => ({ itemId: String(itemId), unit: orderedUnit ?? '', size: unitSize }))
    }
    // The key starts a fresh form once something was saved
    return <PurchaseForm key={`${order.id}-${updatedAt.getTime()}`} action={saveOrder.bind(null, order.id)} suppliers={suppliers} items={items} order={draft} canDelete={access.canDelete}/>
}

export default function Purchase({ params }: PageProps<'/purchase/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={4} isUpdate/>}>
            <PurchaseContent params={params}/>
        </Suspense>
    )
}
