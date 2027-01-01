import { redirect } from 'next/navigation'
import { toCsv } from '@/app/lib/csv'
import { readSession, verifyPageAccess, withSession } from '@/app/lib/dal'
import { importColumnNames, importColumns, type ImportColumn } from '@/app/lib/import-options'

const example: Record<ImportColumn, string> = {
    name: 'A4 paper', sku: 'PAPER-A4', unit: 'Pack', category: 'Office supplies', price: '250.00', cost: '180.00',
    hasStock: 'Yes', minimumStock: '10', openingStock: '40', description: '500 sheets'
}

// A file to start an import with. Opened by a link, so it goes to another screen when someone can't have it.
export async function GET(){
    const session = await readSession()
    if(!session?.user) redirect('/api/session/expired')
    const { canSeeCosts } = await withSession(session, () => verifyPageAccess('/item', 'canCreate'))
    const names = importColumnNames.filter((name) => name !== 'cost' || canSeeCosts)
    return new Response(toCsv(names.map((name) => ({ label: importColumns[name].label, type: 'text' })), [names.map((name) => example[name])]), {
        headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="items-template.csv"', 'Cache-Control': 'no-store' }
    })
}
