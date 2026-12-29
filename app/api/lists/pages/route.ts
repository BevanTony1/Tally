import { getPageList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'
import { canManagePages } from '@/app/lib/roles'

export const GET = () => listResponse(getPageList, canManagePages)
