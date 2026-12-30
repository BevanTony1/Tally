import { getReportOptions } from '@/app/lib/reports'
import { listResponse } from '@/app/lib/list-response'
import { reportRoute } from '@/app/lib/report-options'

export const GET = () => listResponse(getReportOptions, reportRoute)
