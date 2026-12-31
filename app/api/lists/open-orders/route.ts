import { getOpenOrders } from '@/app/lib/dashboard-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getOpenOrders, '/purchase')
