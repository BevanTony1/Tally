import { getPaymentMethodList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'
import { paymentMethodRoute } from '@/app/lib/payment-options'

export const GET = () => listResponse(getPaymentMethodList, paymentMethodRoute)
