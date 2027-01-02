'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import AmountField from './AmountField'
import DatePicker from './DatePicker'
import DeleteExpenseButton from './DeleteExpenseButton'
import ExpenseCategoryField from './ExpenseCategoryField'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { ExpenseFormState, ExpenseValues } from '@/app/actions/expenses'
import { billPaymentMethodNames, billPaymentMethods } from '@/app/lib/bill-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { useFormRound } from '@/hooks/use-form-round'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

type ExpenseFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: ExpenseFormState, formData: FormData) => Promise<ExpenseFormState>
    categories: string[]
    // Only for a new one. Another one for each form, so sending the same one twice doesn't add two.
    expenseKey?: string
    // The saved expense, or nothing when adding one
    expense?: ExpenseValues & { id: number, createdBy: string | null }
    canDelete?: boolean
}

type NewExpenseFormProps = Pick<ExpenseFormProps, 'action' | 'categories'> & {
    expenseKey: string
    // Of the expenses this user added. Several, because another tab can add one at the same moment.
    usedKeys: string[]
}

const methodItems = billPaymentMethodNames.map((name) => ({ value: name, label: billPaymentMethods[name].label }))

export function NewExpenseForm({ expenseKey, usedKeys, ...props }: NewExpenseFormProps){
    const { key, round } = useFormRound(expenseKey, usedKeys)
    return <ExpenseForm key={round} expenseKey={key} {...props}/>
}

export default function ExpenseForm({ action: saveAction, categories, expenseKey, expense, canDelete = false }: ExpenseFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<ExpenseValues>({
        saved: {
            amount: expense?.amount ?? '',
            date: expense?.date ?? '',
            category: expense?.category ?? '',
            method: expense?.method ?? 'bank',
            paidTo: expense?.paidTo ?? '',
            note: expense?.note ?? ''
        },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data && !data.success ? data.inputs : undefined
    })

    // Stays the same while the form is open, also when the category is renamed meanwhile
    const [startCategory] = useState((data && !data.success ? data.startCategory : undefined) ?? expense?.category)

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }
    const errorText = (key: keyof ExpenseValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            {expenseKey && <input type='hidden' name='expenseKey' value={expenseKey}/>}
            {startCategory !== undefined && <input type='hidden' name='startCategory' value={startCategory}/>}
            <FormCard>
                <FormHeader
                  title={expense ? `Expense #${expense.id}` : 'Add an expense'}
                  description={expense ? expense.createdBy && <span className='wrap-anywhere'>Added by {expense.createdBy}</span> : 'Something you paid that isn\'t an item, like rent or electricity.'}
                  isUpdated={Boolean(expense) && isChanged}
                >
                    <ButtonGroup aria-label='Expense actions'>
                        {expense && (
                            <>
                                {canDelete && <DeleteExpenseButton expense={expense} disabled={isPending}/>}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved expense can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(expense) && !isChanged)}>{expense ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <AmountField id='expense-amount' name='amount' label='Amount' value={value.amount} onChange={(amount) => change({ amount }, 'amount')} error={result?.errors?.amount}/>
                    <div className='grid content-start gap-2'>
                        <Label id='expense-date-label' htmlFor='expense-date'>Date</Label>
                        <DatePicker id='expense-date' name='date' labelId='expense-date-label' value={value.date || today || ''} onChange={(date) => change({ date })}/>
                        {errorText('date')}
                    </div>
                    <ExpenseCategoryField categories={categories} startCategory={startCategory} value={value.category} onChange={(category) => change({ category })} error={result?.errors?.category}/>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='expense-method'>Method</Label>
                        <Select name='method' items={methodItems} value={value.method} onValueChange={(method) => method && change({ method })}>
                            <SelectTrigger id='expense-method' className='w-full min-w-0'>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {methodItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {errorText('method')}
                    </div>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='expense-paid-to'>Paid to</Label>
                        <Input id='expense-paid-to' name='paidTo' type='text' placeholder='Like the landlord' value={value.paidTo} onChange={(event) => change({ paidTo: event.target.value }, 'paidTo')} autoComplete='off' maxLength={255}/>
                        {errorText('paidTo')}
                    </div>
                    <div className='col-span-full grid content-start gap-2'>
                        <Label htmlFor='expense-note'>Note</Label>
                        <Textarea id='expense-note' name='note' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} maxLength={5000} rows={2}/>
                        {errorText('note')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
