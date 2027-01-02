import Link from 'next/link'
import { Button } from '@/components/ui/button'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { invoiceRoute } from '@/app/lib/invoice-options'

// Instead of the form for a new invoice, because a quotation gives one invoice at most
export default function QuotationInvoiced({ quotationId, invoiceId }: { quotationId: number, invoiceId: number }){
    return(
        <FormCard>
            <FormHeader title='New invoice' description={`Invoice #${invoiceId} was made from quotation #${quotationId} already.`}>
                <Button nativeButton={false} render={<Link href={`${invoiceRoute}/${invoiceId}`}/>}>View invoice</Button>
            </FormHeader>
        </FormCard>
    )
}
