import { getSupplierList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getSupplierList, '/supplier')
