import { listResponse } from '@/app/lib/list-response'
import { toReceiptType } from '@/app/lib/receipt-options'
import { getReceipt } from '@/app/lib/receipts'

export async function GET(_request: Request, { params }: RouteContext<'/api/receipts/[type]/[id]'>){
    const { type: name, id } = await params
    const type = toReceiptType(name)
    return listResponse(async () => type && /^[1-9]\d{0,8}$/.test(id) ? getReceipt(type, Number(id)) : undefined)
}
