import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { NewExpenseForm } from '@/app/components/ui/ExpenseForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createExpense } from '@/app/actions/expenses'
import { getExpenseCategories, getRecentExpenseKeys, verifyPageAccess } from '@/app/lib/dal'
import { expenseRoute } from '@/app/lib/expense-options'

async function NewExpenseContent(){
    await verifyPageAccess(expenseRoute, 'canCreate')
    const [categories, usedKeys] = await Promise.all([getExpenseCategories(), getRecentExpenseKeys()])
    return <NewExpenseForm action={createExpense} categories={categories.map(({ name }) => name)} expenseKey={randomUUID()} usedKeys={usedKeys}/>
}

export default function NewExpense(){
    return(
        <Suspense fallback={<FormSkeleton fields={6}/>}>
            <NewExpenseContent/>
        </Suspense>
    )
}
