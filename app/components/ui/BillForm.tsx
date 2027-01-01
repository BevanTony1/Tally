'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import BillFields from './BillFields'
import { useAmounts } from './CurrencyProvider'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import RecordPicker from './RecordPicker'
import TableEmptyRow from './TableEmptyRow'
import type { NewBillFormState, NewBillValues } from '@/app/actions/bills'
import { receiptPrefix, sumAmounts, termsDueDate } from '@/app/lib/bill-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { useFormRound } from '@/hooks/use-form-round'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

type UnbilledSupplier = {
    id: number, name: string, paymentTerms: number | null
    receipts: { id: number, orderId: number, date: string, note: string, amount: string }[]
}

type BillFormProps = {
    action: (prevState: NewBillFormState, formData: FormData) => Promise<NewBillFormState>
    // Only those with deliveries that have no bill yet
    suppliers: UnbilledSupplier[]
    // The delivery that was chosen on another screen
    receiptId?: number
    // Another one for each form, so sending the same one twice doesn't add two
    billKey: string
}

type NewBillFormProps = BillFormProps & {
    // Of the bills this user added. Several, because another tab can add one at the same moment.
    usedKeys: string[]
}

// Null while it wasn't typed or picked. Then it follows from the supplier and the deliveries.
type Draft = Omit<NewBillValues, 'amount' | 'dueDate'> & { amount: string | null, dueDate: string | null }

const countText = (count: number) => count === 1 ? '1 delivery' : `${count} deliveries`

// Adds a bill. What can be changed later is in BillEditForm.
export default function NewBillForm({ billKey, usedKeys, ...props }: NewBillFormProps){
    const { key, round } = useFormRound(billKey, usedKeys)
    return <BillForm key={`${round}-${props.receiptId}`} billKey={key} {...props}/>
}

function BillForm({ action: saveAction, suppliers, receiptId, billKey }: BillFormProps){
    const showAmount = useAmounts()
    const [result, action, isPending] = useActionState(saveAction, null)
    const today = useToday()
    const chosen = suppliers.find((supplier) => supplier.receipts.some((receipt) => receipt.id === receiptId))
    const { value, change } = useFormHistory<Draft>({
        saved: { billKey, supplierId: chosen ? String(chosen.id) : '', number: '', billDate: '', dueDate: null, amount: null, note: '', receipts: chosen && receiptId !== undefined ? { [receiptId]: true } : {} },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: result?.inputs
    })

    const supplier = suppliers.find((supplier) => String(supplier.id) === value.supplierId)
    const receipts = supplier?.receipts ?? []
    const ticked = receipts.filter((receipt) => value.receipts[receipt.id])
    const receiptsAmount = ticked.length === 0 ? '' : sumAmounts(ticked.map((receipt) => receipt.amount))
    const billDate = value.billDate || today || ''
    const termsDate = termsDueDate(billDate, supplier?.paymentTerms ?? null)
    const shown = { number: value.number, billDate, dueDate: value.dueDate ?? termsDate, amount: value.amount ?? receiptsAmount, note: value.note }

    const pickSupplier = (supplierId: string) => {
        const found = suppliers.find((supplier) => String(supplier.id) === supplierId)
        // With only one there is nothing to choose. The due date goes by the terms of this supplier again.
        change({ supplierId, dueDate: null, amount: null, receipts: found?.receipts.length === 1 ? { [found.receipts[0].id]: true } : {} })
    }
    const errorText = (key: 'supplierId' | 'receipts') => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='billKey' value={value.billKey}/>
            <FormCard>
                <FormHeader title='Add a bill' description='What a supplier wants to be paid for one or more deliveries.'>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid content-start gap-2'>
                    <Label htmlFor='bill-supplier'>Supplier</Label>
                    <RecordPicker id='bill-supplier' name='supplierId' records={suppliers} getLabel={(supplier) => supplier.name} getDetail={(supplier) => `${countText(supplier.receipts.length)} without a bill`} value={value.supplierId} onChange={pickSupplier} placeholder='Search by name' emptyMessage='Every delivery has a bill. Receive a purchase order first.'/>
                    {errorText('supplierId')}
                </div>
                <div className='grid gap-3'>
                    <h2 className='text-sm font-medium'>Deliveries on this bill</h2>
                    {errorText('receipts')}
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className='w-10'>
                                    {receipts.length > 1 && <Checkbox aria-label='Every delivery' checked={ticked.length === receipts.length} onCheckedChange={(isChecked) => change({ receipts: isChecked ? Object.fromEntries(receipts.map((receipt) => [receipt.id, true])) : {} })}/>}
                                </TableHead>
                                <TableHead>Receipt</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Purchase order</TableHead>
                                <TableHead>Delivery note</TableHead>
                                <TableHead className='text-right'>Amount</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {receipts.map((receipt) => (
                                <TableRow key={receipt.id}>
                                    <TableCell><Checkbox id={`bill-receipt-${receipt.id}`} name={`${receiptPrefix}${receipt.id}`} checked={value.receipts[receipt.id] ?? false} onCheckedChange={(isChecked) => change({ receipts: { ...value.receipts, [receipt.id]: isChecked } })}/></TableCell>
                                    <TableCell className='font-medium'><Label htmlFor={`bill-receipt-${receipt.id}`}>#{receipt.id}</Label></TableCell>
                                    <TableCell className='tabular-nums'>{receipt.date}</TableCell>
                                    <TableCell>#{receipt.orderId}</TableCell>
                                    <TableCell className='max-w-48 truncate'>{receipt.note}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{showAmount(receipt.amount)}</TableCell>
                                </TableRow>
                            ))}
                            {!supplier && <TableEmptyRow colSpan={6}>Choose a supplier first.</TableEmptyRow>}
                        </TableBody>
                    </Table>
                </div>
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <BillFields
                      value={shown}
                      onChange={change}
                      errors={result?.errors}
                      receiptsAmount={receiptsAmount}
                      dueDateHelp={supplier && supplier.paymentTerms !== null && `The payment terms of this supplier are ${supplier.paymentTerms === 1 ? '1 day' : `${supplier.paymentTerms} days`}.`}
                    />
                </div>
            </FormCard>
        </form>
    )
}
