'use client'
import { useAmounts } from './CurrencyProvider'
import DeleteDialog from './DeleteDialog'
import { deleteExpense } from '@/app/actions/expenses'

export default function DeleteExpenseButton({ expense, disabled }: { expense: { id: number, category: string, amount: string }, disabled?: boolean }){
    const showAmount = useAmounts()
    return(
        <DeleteDialog
          title={`Delete expense #${expense.id}?`}
          description={<><span className='font-medium text-foreground'>{showAmount(expense.amount)}</span> for <span className='font-medium text-foreground'>{expense.category}</span> will be deleted. This can&apos;t be undone.</>}
          disabled={disabled}
          onDelete={() => deleteExpense(expense.id)}
        />
    )
}
