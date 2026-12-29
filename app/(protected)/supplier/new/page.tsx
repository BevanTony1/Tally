import { Suspense } from 'react'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import SupplierForm from '@/app/components/ui/SupplierForm'
import { saveSupplier } from '@/app/actions/suppliers'
import { getLatestSupplierId, verifyPageAccess } from '@/app/lib/dal'

async function NewSupplierContent(){
    await verifyPageAccess('/supplier', 'canCreate')
    // The key starts a fresh form once a supplier was created
    return <SupplierForm key={await getLatestSupplierId()} action={saveSupplier.bind(null, null)}/>
}

export default function NewSupplier(){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <NewSupplierContent/>
        </Suspense>
    )
}
