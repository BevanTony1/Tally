import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import InvoiceForm from '@/app/components/ui/InvoiceForm'
import QuotationInvoiced from '@/app/components/ui/QuotationInvoiced'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createInvoice } from '@/app/actions/invoices'
import { db } from '@/db/index'
import { selectTax } from '@/app/lib/accounting'
import { getInvoiceOptions, getLocationOptions, getPageAccess, getQuotation, getRecentInvoiceKeys, verifyPageAccess } from '@/app/lib/dal'
import { invoiceRoute } from '@/app/lib/invoice-options'
import { quotationRoute } from '@/app/lib/quotation-options'

async function NewInvoiceContent({ searchParams }: { searchParams: PageProps<'/invoice/new'>['searchParams'] }){
    await verifyPageAccess(invoiceRoute, 'canCreate')
    // Made from a quotation when there is one in the address
    const { quotation: param } = await searchParams
    const quotation = typeof param === 'string' && /^[1-9]\d{0,8}$/.test(param) && await getPageAccess(quotationRoute) ? await getQuotation(Number(param)) : undefined
    if(param !== undefined && !quotation) notFound()
    if(quotation && quotation.invoiceId !== null) return <QuotationInvoiced quotationId={quotation.id} invoiceId={quotation.invoiceId}/>

    const [{ customers, items }, locations, tax, usedKeys] = await Promise.all([getInvoiceOptions(quotation?.id ?? null), getLocationOptions(), selectTax(db), getRecentInvoiceKeys()])
    // The key starts over for another quotation
    return <InvoiceForm key={quotation?.id ?? 'new'} action={createInvoice} customers={customers} items={items} locations={locations} tax={tax} quotation={quotation} invoiceKey={randomUUID()} usedKeys={usedKeys}/>
}

export default function NewInvoice({ searchParams }: PageProps<'/invoice/new'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <NewInvoiceContent searchParams={searchParams}/>
        </Suspense>
    )
}
