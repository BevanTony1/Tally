import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import DeleteSupplierButton from '@/app/components/ui/DeleteSupplierButton'
import DetailList from '@/app/components/ui/DetailList'
import FormCard from '@/app/components/ui/FormCard'
import FormHeader from '@/app/components/ui/FormHeader'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import SupplierForm from '@/app/components/ui/SupplierForm'
import { saveSupplier } from '@/app/actions/suppliers'
import { getSupplier, verifyPageAccess } from '@/app/lib/dal'

async function EditSupplierContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess('/supplier')
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getSupplier(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, paymentTerms, ...supplier } = saved
    if(!access.canEdit){
        return(
            <FormCard>
                <FormHeader title={`Supplier #${supplier.id}`} description='Your role can&apos;t edit this.'>{access.canDelete && <DeleteSupplierButton supplier={supplier}/>}</FormHeader>
                <DetailList details={[
                    { label: 'Name', text: supplier.name },
                    { label: 'Contact person', text: supplier.contactPerson },
                    { label: 'Phone', text: supplier.phone },
                    { label: 'Email', text: supplier.email },
                    { label: 'Payment terms in days', text: paymentTerms === null ? '' : String(paymentTerms) },
                    { label: 'Address', text: supplier.address },
                    { label: 'Added by', text: supplier.createdBy }
                ]}/>
            </FormCard>
        )
    }
    // The key starts a fresh form once something was saved
    return <SupplierForm key={`${supplier.id}-${updatedAt.getTime()}`} action={saveSupplier.bind(null, supplier.id)} supplier={{ ...supplier, paymentTerms: paymentTerms === null ? '' : String(paymentTerms) }} canDelete={access.canDelete}/>
}

export default function EditSupplier({ params }: PageProps<'/supplier/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5} isUpdate/>}>
            <EditSupplierContent params={params}/>
        </Suspense>
    )
}
