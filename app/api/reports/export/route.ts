import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { toCsv } from '@/app/lib/csv'
import { readSession, withSession } from '@/app/lib/dal'
import { parseReportQuery, reports } from '@/app/lib/report-options'
import { getReport } from '@/app/lib/reports'

// A link opens this, so unlike the lists it goes to another screen when someone can't have it. getReport checks the role.
export async function GET(request: NextRequest){
    const session = await readSession()
    if(!session?.user) redirect('/api/session/expired')
    const query = parseReportQuery(request.nextUrl.searchParams)
    const { columns, rows } = await withSession(session, () => getReport(query, null))

    const days = query.report === 'value' ? [query.to] : query.from === query.to ? [query.from] : [query.from && `from-${query.from}`, query.to && `to-${query.to}`]
    const name = [reports[query.report].label.toLowerCase().replaceAll(' ', '-'), ...days].filter(Boolean).join('-')
    return new Response(toCsv(columns, rows), {
        headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"`, 'Cache-Control': 'no-store' }
    })
}
