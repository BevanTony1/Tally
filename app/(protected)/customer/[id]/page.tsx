import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import DeleteCustomerButton from '@/app/components/ui/DeleteCustomerButton'
import DetailList from '@/app/components/ui/DetailList'
import FormCard from '@/app/components/ui/FormCard'
import FormHeader from '@/app/components/ui/FormHeader'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import CustomerForm from '@/app/components/ui/CustomerForm'
import { saveCustomer } from '@/app/actions/customers'
import { getCustomer, verifyPageAccess } from '@/app/lib/dal'

async function EditCustomerContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess('/customer')
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getCustomer(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...customer } = saved
    if(!access.canEdit){
        return(
            <FormCard>
                <FormHeader title={`Customer #${customer.id}`} description='Your role can&apos;t edit this.'>{access.canDelete && <DeleteCustomerButton customer={customer}/>}</FormHeader>
                <DetailList details={[
                    { label: 'Name', text: customer.name },
                    { label: 'Phone', text: customer.phone },
                    { label: 'Email', text: customer.email },
                    { label: 'Address', text: customer.address },
                    { label: 'Added by', text: customer.createdBy }
                ]}/>
            </FormCard>
        )
    }
    // The key starts a fresh form once something was saved
    return <CustomerForm key={`${customer.id}-${updatedAt.getTime()}`} action={saveCustomer.bind(null, customer.id)} customer={customer} canDelete={access.canDelete}/>
}

export default function EditCustomer({ params }: PageProps<'/customer/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={4} isUpdate/>}>
            <EditCustomerContent params={params}/>
        </Suspense>
    )
}
