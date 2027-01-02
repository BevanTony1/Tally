'use client'
import PrintedReceipt from '@/app/components/ui/PrintedReceipt'
import type { Receipt, ReceiptType } from '@/app/lib/receipt-options'
import { usePrinter } from './use-printer'

// Loads a receipt and opens the print window of the browser with it.
// Put paper somewhere on the screen. It is only visible in print, instead of everything else.
export function useReceiptPrinter(){
    const { print, isLoading, paper, handleDone } = usePrinter<Receipt>('Could not load the receipt')
    return {
        print: (type: ReceiptType, id: number) => print(`/api/receipts/${type}/${id}`),
        isLoading,
        paper: paper && <PrintedReceipt receipt={paper} onDone={handleDone}/>
    }
}
