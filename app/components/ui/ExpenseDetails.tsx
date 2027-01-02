'use client'
import { useAmounts } from './CurrencyProvider'
import DeleteExpenseButton from './DeleteExpenseButton'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { billPaymentMethods, type BillPaymentMethod } from '@/app/lib/bill-options'

type ExpenseDetailsProps = {
    expense: { id: number, amount: string, date: string, category: string, method: BillPaymentMethod, paidTo: string, note: string, createdBy: string | null }
    canDelete: boolean
}

// An expense for who can't change it
export default function ExpenseDetails({ expense, canDelete }: ExpenseDetailsProps){
    const showAmount = useAmounts()

    return(
        <FormCard>
            <FormHeader title={`Expense #${expense.id}`}>{canDelete && <DeleteExpenseButton expense={expense}/>}</FormHeader>
            <DetailList details={[
                { label: 'Amount', text: showAmount(expense.amount) },
                { label: 'Date', text: expense.date },
                { label: 'Category', text: expense.category },
                { label: 'Method', text: billPaymentMethods[expense.method].label },
                { label: 'Paid to', text: expense.paidTo },
                { label: 'Added by', text: expense.createdBy },
                { label: 'Note', text: expense.note }
            ]}/>
        </FormCard>
    )
}
