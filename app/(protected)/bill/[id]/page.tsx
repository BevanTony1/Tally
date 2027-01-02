import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import BillDetails from '@/app/components/ui/BillDetails'
import BillEditForm from '@/app/components/ui/BillEditForm'
import BillPayments from '@/app/components/ui/BillPayments'
import PaymentForm from '@/app/components/ui/PaymentForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { addPayment, saveBill } from '@/app/actions/bills'
import { billLeft, billRoute, billStatus } from '@/app/lib/bill-options'
import { db } from '@/db/index'
import { getBill, getPageAccess, getPaymentKeys, verifyPageAccess } from '@/app/lib/dal'
import { selectPaymentOptions } from '@/app/lib/payment-methods'

async function BillContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(billRoute)
    const { id } = await params
    const [saved, receivingAccess] = await Promise.all([/^[1-9]\d{0,8}$/.test(id) ? getBill(Number(id)) : undefined, getPageAccess('/receiving')])
    if(!saved) notFound()
    const [usedKeys, methods] = access.canEdit ? await Promise.all([getPaymentKeys(saved.id), selectPaymentOptions(db, 'forPurchases')]) : [[], []]
    const { updatedAt, ...bill } = saved
    const shared = { bill, canDelete: access.canDelete && bill.payments.length === 0, canOpenReceipts: receivingAccess !== null }

    return(
        <div className='flex flex-col gap-4'>
            {access.canEdit ? <BillEditForm key={`bill-${bill.id}`} action={saveBill.bind(null, bill.id)} version={updatedAt.getTime()} {...shared}/> : <BillDetails {...shared}/>}
            <BillPayments bill={bill} canDelete={access.canDelete}/>
            {access.canEdit && billStatus(bill) !== 'paid' && <PaymentForm key={`payment-${bill.id}`} action={addPayment.bind(null, bill.id)} paymentKey={randomUUID()} usedKeys={usedKeys} left={billLeft(bill)} methods={methods}/>}
        </div>
    )
}

export default function Bill({ params }: PageProps<'/bill/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5} isUpdate/>}>
            <BillContent params={params}/>
        </Suspense>
    )
}
