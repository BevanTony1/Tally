import { invoiceRoute } from '@/app/lib/invoice-options'
import { listResponse } from '@/app/lib/list-response'
import { getPrintedInvoice } from '@/app/lib/receipts'

export async function GET(_request: Request, { params }: RouteContext<'/api/invoices/[id]'>){
    const { id } = await params
    return listResponse(async () => /^[1-9]\d{0,8}$/.test(id) ? getPrintedInvoice(Number(id)) : undefined, invoiceRoute)
}
