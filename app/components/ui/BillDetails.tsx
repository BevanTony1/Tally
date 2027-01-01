'use client'
import { BillDifference } from './BillFields'
import BillReceipts from './BillReceipts'
import BillStatusBadge from './BillStatusBadge'
import { useAmounts } from './CurrencyProvider'
import DeleteBillButton from './DeleteBillButton'
import DetailList from './DetailList'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { sumAmounts } from '@/app/lib/bill-options'

type BillDetailsProps = {
    bill: {
        id: number, supplier: string, number: string, billDate: string, dueDate: string, amount: string, paid: string, note: string, createdBy: string | null
        receipts: { id: number, orderId: number, date: string, note: string, amount: string }[]
    }
    // Not while it has payments
    canDelete: boolean
    canOpenReceipts: boolean
}

// A bill for who can't change it
export default function BillDetails({ bill, canDelete, canOpenReceipts }: BillDetailsProps){
    const showAmount = useAmounts()

    return(
        <FormCard>
            <FormHeader title={`Bill #${bill.id}`} description={<BillStatusBadge bill={bill}/>}>{canDelete && <DeleteBillButton bill={bill}/>}</FormHeader>
            <DetailList details={[
                { label: 'Supplier', text: bill.supplier },
                { label: 'Bill number', text: bill.number },
                { label: 'Bill date', text: bill.billDate },
                { label: 'Due date', text: bill.dueDate },
                { label: 'Amount', text: <>{showAmount(bill.amount)} <BillDifference amount={bill.amount} receiptsAmount={sumAmounts(bill.receipts.map((receipt) => receipt.amount))}/></> },
                { label: 'Added by', text: bill.createdBy },
                { label: 'Note', text: bill.note }
            ]}/>
            <BillReceipts receipts={bill.receipts} canOpen={canOpenReceipts}/>
        </FormCard>
    )
}
