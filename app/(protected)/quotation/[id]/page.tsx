import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import QuotationDetails from '@/app/components/ui/QuotationDetails'
import QuotationForm from '@/app/components/ui/QuotationForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveQuotation } from '@/app/actions/quotations'
import { db } from '@/db/index'
import { selectTax } from '@/app/lib/accounting'
import { getPageAccess, getQuotation, getQuotationOptions, verifyPageAccess } from '@/app/lib/dal'
import { invoiceRoute } from '@/app/lib/invoice-options'
import { quotationRoute } from '@/app/lib/quotation-options'

async function QuotationContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(quotationRoute)
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getQuotation(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...quotation } = saved
    const invoiceAccess = await getPageAccess(invoiceRoute)
    const canInvoice = quotation.invoiceId === null && (invoiceAccess?.canCreate ?? false)
    const canDelete = quotation.invoiceId === null && access.canDelete
    if(quotation.invoiceId !== null || !access.canEdit){
        return <QuotationDetails quotation={quotation} canDelete={canDelete} canInvoice={canInvoice} canOpenInvoice={invoiceAccess !== null}/>
    }

    const [{ customers, items }, tax] = await Promise.all([getQuotationOptions(quotation.id), selectTax(db)])
    // The key starts a fresh form once something was saved. The other key is only used for new ones.
    return <QuotationForm key={`${quotation.id}-${updatedAt.getTime()}`} action={saveQuotation.bind(null, quotation.id)} customers={customers} items={items} tax={tax} quotationKey={randomUUID()} quotation={quotation} canDelete={canDelete} canInvoice={canInvoice}/>
}

export default function Quotation({ params }: PageProps<'/quotation/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={4} isUpdate/>}>
            <QuotationContent params={params}/>
        </Suspense>
    )
}
