import { getHelp } from '@/app/lib/help'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getHelp, '/knowledge-base')
