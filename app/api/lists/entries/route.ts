import type { NextRequest } from 'next/server'
import { getEntryList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'
import { parsePageNumber } from '@/app/lib/page-routes'

export const GET = (request: NextRequest) => {
    const { searchParams } = request.nextUrl
    return listResponse(() => getEntryList(searchParams.get('path') ?? '', parsePageNumber(searchParams.get('page'))))
}
