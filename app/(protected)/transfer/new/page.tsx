import { Suspense } from 'react'
import FormCard from '@/app/components/ui/FormCard'
import FormHeader from '@/app/components/ui/FormHeader'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import TransferForm from '@/app/components/ui/TransferForm'
import { createTransfer } from '@/app/actions/transfers'
import { getLatestTransferId, getLocationOptions, getStockItems, verifyPageAccess } from '@/app/lib/dal'
import { hasSeveralLocations } from '@/app/lib/location-options'

async function NewTransferContent(){
    await verifyPageAccess('/transfer', 'canCreate')
    const [locations, items, latestId] = await Promise.all([getLocationOptions(), getStockItems('/transfer'), getLatestTransferId()])
    if(!hasSeveralLocations(locations)){
        return <FormCard><FormHeader title='New stock transfer' description='There is only one location. Add another one on the Locations page first.'>{null}</FormHeader></FormCard>
    }
    // The key starts a fresh form once something was moved
    return <TransferForm key={latestId} action={createTransfer} locations={locations} items={items}/>
}

export default function NewTransfer(){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewTransferContent/>
        </Suspense>
    )
}
