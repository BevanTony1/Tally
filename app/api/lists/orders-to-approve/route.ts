import { getOrdersToApprove } from '@/app/lib/dashboard-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getOrdersToApprove, '/purchase')
