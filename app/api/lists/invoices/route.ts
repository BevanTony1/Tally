import { invoiceRoute } from '@/app/lib/invoice-options'
import { getInvoiceList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getInvoiceList, invoiceRoute)
