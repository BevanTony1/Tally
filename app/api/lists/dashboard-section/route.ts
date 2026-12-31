import type { NextRequest } from 'next/server'
import { getDashboardSection } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = (request: NextRequest) => {
    const page = request.nextUrl.searchParams.get('page') ?? ''
    return listResponse(async () => /^[1-9]\d{0,8}$/.test(page) ? getDashboardSection(Number(page)) : undefined)
}
