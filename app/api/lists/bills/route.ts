import { billRoute } from '@/app/lib/bill-options'
import { getBillList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getBillList, billRoute)
