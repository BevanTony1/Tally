'use client'
import { RiPrinterLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import PrintedInvoice from './PrintedInvoice'
import type { PrintableInvoice } from '@/app/lib/invoice-options'
import { usePrinter } from '@/hooks/use-printer'

// The print window can also save it as PDF
export default function PrintInvoiceButton({ id }: { id: number }){
    const { print, isLoading, paper, handleDone } = usePrinter<PrintableInvoice>('Could not load the invoice')

    return(
        <>
            {/* Keeps the focus while it is off, for people who use the keyboard */}
            <Button type='button' variant='outline' disabled={isLoading} focusableWhenDisabled onClick={() => print(`/api/invoices/${id}`)}><RiPrinterLine data-icon='inline-start'/>Print invoice</Button>
            {paper && <PrintedInvoice invoice={paper} onDone={handleDone}/>}
        </>
    )
}
