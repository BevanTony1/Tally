import { Suspense } from 'react'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import CustomerForm from '@/app/components/ui/CustomerForm'
import { saveCustomer } from '@/app/actions/customers'
import { getLatestCustomerId, verifyPageAccess } from '@/app/lib/dal'

async function NewCustomerContent(){
    await verifyPageAccess('/customer', 'canCreate')
    // The key starts a fresh form once a customer was created
    return <CustomerForm key={await getLatestCustomerId()} action={saveCustomer.bind(null, null)}/>
}

export default function NewCustomer(){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewCustomerContent/>
        </Suspense>
    )
}
