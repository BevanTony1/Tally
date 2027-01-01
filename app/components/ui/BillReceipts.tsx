'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import { sumAmounts } from '@/app/lib/bill-options'

type BillReceiptsProps = {
    receipts: { id: number, orderId: number, date: string, note: string, amount: string }[]
    // Whether the user can open Receiving
    canOpen: boolean
}

// The deliveries a saved bill is for
export default function BillReceipts({ receipts, canOpen }: BillReceiptsProps){
    const showAmount = useAmounts()

    return(
        <div className='grid gap-3'>
            <h2 className='text-sm font-medium'>Deliveries on this bill</h2>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Receipt</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Purchase order</TableHead>
                        <TableHead>Delivery note</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {receipts.map((receipt, index) => (
                        <TableRow key={receipt.id}>
                            <TableIndexCell index={index}/>
                            <TableCell className='font-medium'>{canOpen ? <Link href={`/receiving/${receipt.id}`} className='hover:underline'>#{receipt.id}</Link> : `#${receipt.id}`}</TableCell>
                            <TableCell className='tabular-nums'>{receipt.date}</TableCell>
                            <TableCell>#{receipt.orderId}</TableCell>
                            <TableCell className='max-w-48 truncate'>{receipt.note}</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(receipt.amount)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                {receipts.length > 1 && (
                    <TableFooter>
                        <TableRow>
                            <TableCell colSpan={5}>Total</TableCell>
                            <TableCell className='text-right tabular-nums'>{showAmount(sumAmounts(receipts.map((receipt) => receipt.amount)))}</TableCell>
                        </TableRow>
                    </TableFooter>
                )}
            </Table>
        </div>
    )
}
