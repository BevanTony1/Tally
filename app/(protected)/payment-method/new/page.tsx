import { Suspense } from 'react'
import PaymentMethodForm from '@/app/components/ui/PaymentMethodForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { savePaymentMethod } from '@/app/actions/payment-methods'
import { getLatestPaymentMethodId, verifyPageAccess } from '@/app/lib/dal'
import { paymentMethodRoute } from '@/app/lib/payment-options'

async function NewPaymentMethodContent(){
    await verifyPageAccess(paymentMethodRoute, 'canCreate')
    // The key starts a fresh form once a method was created
    return <PaymentMethodForm key={await getLatestPaymentMethodId()} action={savePaymentMethod.bind(null, null)}/>
}

export default function NewPaymentMethod(){
    return(
        <Suspense fallback={<FormSkeleton fields={2}/>}>
            <NewPaymentMethodContent/>
        </Suspense>
    )
}
