import { countRoute } from '@/app/lib/count-options'
import { getCountList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getCountList, countRoute)
