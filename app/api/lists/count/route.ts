import type { NextRequest } from 'next/server'
import { countRoute } from '@/app/lib/count-options'
import { getCountSheet } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = (request: NextRequest) => {
    const id = request.nextUrl.searchParams.get('id') ?? ''
    return listResponse(async () => /^[1-9]\d{0,8}$/.test(id) ? getCountSheet(Number(id)) : undefined, countRoute)
}
