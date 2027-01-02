import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import DeletePaymentMethodButton from '@/app/components/ui/DeletePaymentMethodButton'
import DetailList from '@/app/components/ui/DetailList'
import FormCard from '@/app/components/ui/FormCard'
import FormHeader from '@/app/components/ui/FormHeader'
import PaymentMethodForm from '@/app/components/ui/PaymentMethodForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { savePaymentMethod } from '@/app/actions/payment-methods'
import { getPaymentMethod, verifyPageAccess } from '@/app/lib/dal'
import { paymentMethodRoute } from '@/app/lib/payment-options'

async function EditPaymentMethodContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(paymentMethodRoute)
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getPaymentMethod(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...method } = saved
    if(!access.canEdit || method.isCash){
        return(
            <FormCard>
                <FormHeader title={method.name} description={method.isCash ? 'The cash drawer and the change depend on this, so it can\'t be changed.' : 'Your role can\'t edit this.'}>{access.canDelete && !method.isCash && <DeletePaymentMethodButton method={method}/>}</FormHeader>
                <DetailList details={[
                    { label: 'Sales and returns', text: method.forSales ? 'Yes' : 'No' },
                    { label: 'Bills and expenses', text: method.forPurchases ? 'Yes' : 'No' },
                    { label: 'Added by', text: method.createdBy }
                ]}/>
            </FormCard>
        )
    }
    // The key starts a fresh form once something was saved
    return <PaymentMethodForm key={`${method.id}-${updatedAt.getTime()}`} action={savePaymentMethod.bind(null, method.id)} method={method} canDelete={access.canDelete}/>
}

export default function EditPaymentMethod({ params }: PageProps<'/payment-method/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={2} isUpdate/>}>
            <EditPaymentMethodContent params={params}/>
        </Suspense>
    )
}
