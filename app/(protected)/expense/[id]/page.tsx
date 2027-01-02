import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ExpenseDetails from '@/app/components/ui/ExpenseDetails'
import ExpenseForm from '@/app/components/ui/ExpenseForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveExpense } from '@/app/actions/expenses'
import { getExpense, getExpenseCategories, verifyPageAccess } from '@/app/lib/dal'
import { expenseRoute } from '@/app/lib/expense-options'

async function ExpenseContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(expenseRoute)
    const { id } = await params
    const saved = /^[1-9]\d{0,8}$/.test(id) ? await getExpense(Number(id)) : undefined
    if(!saved) notFound()
    const { updatedAt, ...expense } = saved
    if(!access.canEdit) return <ExpenseDetails expense={expense} canDelete={access.canDelete}/>
    const categories = await getExpenseCategories()
    // The key starts a fresh form once something was saved
    return <ExpenseForm key={`${expense.id}-${updatedAt.getTime()}`} action={saveExpense.bind(null, expense.id)} expense={expense} categories={categories.map(({ name }) => name)} canDelete={access.canDelete}/>
}

export default function Expense({ params }: PageProps<'/expense/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={6} isUpdate/>}>
            <ExpenseContent params={params}/>
        </Suspense>
    )
}
