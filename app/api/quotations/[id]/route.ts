import { listResponse } from '@/app/lib/list-response'
import { quotationRoute } from '@/app/lib/quotation-options'
import { getPrintedQuotation } from '@/app/lib/receipts'

export async function GET(_request: Request, { params }: RouteContext<'/api/quotations/[id]'>){
    const { id } = await params
    return listResponse(async () => /^[1-9]\d{0,8}$/.test(id) ? getPrintedQuotation(Number(id)) : undefined, quotationRoute)
}
