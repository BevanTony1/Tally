import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { NewExpenseForm } from '@/app/components/ui/ExpenseForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createExpense } from '@/app/actions/expenses'
import { db } from '@/db/index'
import { getExpenseCategories, getRecentExpenseKeys, verifyPageAccess } from '@/app/lib/dal'
import { expenseRoute } from '@/app/lib/expense-options'
import { selectPaymentOptions } from '@/app/lib/payment-methods'

async function NewExpenseContent(){
    await verifyPageAccess(expenseRoute, 'canCreate')
    const [categories, usedKeys, methods] = await Promise.all([getExpenseCategories(), getRecentExpenseKeys(), selectPaymentOptions(db, 'forPurchases')])
    return <NewExpenseForm action={createExpense} categories={categories.map(({ name }) => name)} methods={methods} expenseKey={randomUUID()} usedKeys={usedKeys}/>
}

export default function NewExpense(){
    return(
        <Suspense fallback={<FormSkeleton fields={6}/>}>
            <NewExpenseContent/>
        </Suspense>
    )
}
