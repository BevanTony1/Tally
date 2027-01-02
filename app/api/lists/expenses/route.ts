import { expenseRoute } from '@/app/lib/expense-options'
import { getExpenseList } from '@/app/lib/list-data'
import { listResponse } from '@/app/lib/list-response'

export const GET = () => listResponse(getExpenseList, expenseRoute)
