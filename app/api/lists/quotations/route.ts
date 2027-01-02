import { getQuotationList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'
import { quotationRoute } from '@/app/lib/quotation-options'

export const GET = () => listResponse(getQuotationList, quotationRoute)
