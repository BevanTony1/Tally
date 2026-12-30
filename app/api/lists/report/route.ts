import type { NextRequest } from 'next/server'
import { getReportList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'
import { reportRoute } from '@/app/lib/report-options'

export const GET = (request: NextRequest) => listResponse(() => getReportList(request.nextUrl.searchParams), reportRoute)
