import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import BillForm from '@/app/components/ui/BillForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createBill } from '@/app/actions/bills'
import { billRoute } from '@/app/lib/bill-options'
import { getLatestBillKey, getUnbilledReceipts, verifyPageAccess } from '@/app/lib/dal'

async function NewBillContent({ searchParams }: { searchParams: PageProps<'/bill/new'>['searchParams'] }){
    await verifyPageAccess(billRoute, 'canCreate')
    const [suppliers, latestKey, { receipt }] = await Promise.all([getUnbilledReceipts(), getLatestBillKey(), searchParams])
    return <BillForm action={createBill} suppliers={suppliers} receiptId={Number(receipt) || undefined} billKey={randomUUID()} latestKey={latestKey}/>
}

export default function NewBill({ searchParams }: PageProps<'/bill/new'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <NewBillContent searchParams={searchParams}/>
        </Suspense>
    )
}
