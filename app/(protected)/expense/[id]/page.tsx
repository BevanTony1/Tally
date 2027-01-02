import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ExpenseDetails from '@/app/components/ui/ExpenseDetails'
import ExpenseForm from '@/app/components/ui/ExpenseForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveExpense } from '@/app/actions/expenses'
import { db } from '@/db/index'
import { getExpense, getExpenseCategories, verifyPageAccess } from '@/app/lib/dal'
import { expenseRoute } from '@/app/lib/expense-options'
import { selectPaymentOptions } from '@/app/lib/payment-methods'

async function ExpenseContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(expenseRoute)
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getExpense(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, methodKey, ...expense } = saved
    if(!access.canEdit) return <ExpenseDetails expense={expense} canDelete={access.canDelete}/>
    // The one it has can be switched off since
    const [categories, methods] = await Promise.all([getExpenseCategories(), selectPaymentOptions(db, 'forPurchases', [methodKey])])
    // The key starts a fresh form once something was saved
    return <ExpenseForm key={`${expense.id}-${updatedAt.getTime()}`} action={saveExpense.bind(null, expense.id)} expense={{ ...expense, method: methodKey }} categories={categories.map(({ name }) => name)} methods={methods} canDelete={access.canDelete}/>
}

export default function Expense({ params }: PageProps<'/expense/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={6} isUpdate/>}>
            <ExpenseContent params={params}/>
        </Suspense>
    )
}
