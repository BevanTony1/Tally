import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import InvoiceDetails from '@/app/components/ui/InvoiceDetails'
import InvoiceEditForm from '@/app/components/ui/InvoiceEditForm'
import InvoicePayments from '@/app/components/ui/InvoicePayments'
import PaymentForm from '@/app/components/ui/PaymentForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { addInvoicePayment, saveInvoice } from '@/app/actions/invoices'
import { db } from '@/db/index'
import { selectNeedsShift } from '@/app/lib/accounting'
import { billLeft, billStatus } from '@/app/lib/bill-options'
import { getInvoice, getInvoicePaymentKeys, getLocationOptions, getPageAccess, verifyPageAccess } from '@/app/lib/dal'
import { invoiceRoute, toBillAmounts } from '@/app/lib/invoice-options'
import { hasSeveralLocations } from '@/app/lib/location-options'
import { selectPaymentOptions } from '@/app/lib/payment-methods'
import { cashKey } from '@/app/lib/payment-options'
import { quotationRoute } from '@/app/lib/quotation-options'
import { returnRoute } from '@/app/lib/return-options'
import { selectOpenShift } from '@/app/lib/shifts'

async function InvoiceContent({ params }: { params: Promise<{ id: string }> }){
    const { userId, access } = await verifyPageAccess(invoiceRoute)
    const { id } = await params
    const invoice = /^[1-9]\d{0,8}$/.test(id) ? await getInvoice(Number(id)) : undefined
    if(!invoice) notFound()
    const [locations, saleAccess, returnAccess, quotationAccess] = await Promise.all([getLocationOptions(), getPageAccess('/sale'), getPageAccess(returnRoute), getPageAccess(quotationRoute)])
    const [usedKeys, methods, shift, needsShift] = access.canEdit ? await Promise.all([getInvoicePaymentKeys(invoice.id), selectPaymentOptions(db, 'forSales'), selectOpenShift(db, userId), selectNeedsShift(db)]) : [[], [], undefined, false]
    const amounts = toBillAmounts(invoice)

    return(
        <div className='flex flex-col gap-4'>
            <InvoiceDetails invoice={invoice} showLocation={hasSeveralLocations(locations)} canEdit={access.canEdit} canOpenSale={saleAccess !== null} canReturn={returnAccess?.canCreate ?? false} canOpenQuotation={quotationAccess !== null}/>
            <InvoicePayments invoice={invoice} canDelete={access.canDelete} canOpenReturns={returnAccess !== null}/>
            {access.canEdit && billStatus(amounts) !== 'paid' && (
                <PaymentForm
                  key={`payment-${invoice.id}`}
                  action={addInvoicePayment.bind(null, invoice.id)}
                  paymentKey={randomUUID()}
                  usedKeys={usedKeys}
                  left={billLeft(amounts)}
                  methods={methods}
                  firstMethod={cashKey}
                  description='Records what the customer paid.'
                  shiftId={shift?.id ?? null}
                  needsShift={needsShift}
                />
            )}
            {access.canEdit && <InvoiceEditForm key={`invoice-${invoice.id}`} action={saveInvoice.bind(null, invoice.id)} invoice={{ dueDate: invoice.dueDate, note: invoice.note }} version={invoice.updatedAt.getTime()}/>}
        </div>
    )
}

export default function Invoice({ params }: PageProps<'/invoice/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={5} isUpdate/>}>
            <InvoiceContent params={params}/>
        </Suspense>
    )
}
