import type { NextRequest } from 'next/server'
import { billRoute } from '@/app/lib/bill-options'
import { getBillsToPaySection } from '@/app/lib/dashboard-data'
import { listResponse } from '@/app/lib/list-response'
import { dateSchema } from '@/app/lib/stock-schemas'

export const GET = (request: NextRequest) => {
    const today = dateSchema.safeParse(request.nextUrl.searchParams.get('today') ?? '')
    return listResponse(async () => today.success ? getBillsToPaySection(today.data) : undefined, billRoute)
}
