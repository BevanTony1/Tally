'use client'
import { RiPrinterLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import PrintedQuotation from './PrintedQuotation'
import type { PrintableQuotation } from '@/app/lib/quotation-options'
import { usePrinter } from '@/hooks/use-printer'

// Prints what was saved. The print window can also save it as PDF.
export default function PrintQuotationButton({ id, disabled }: { id: number, disabled?: boolean }){
    const { print, isLoading, paper, handleDone } = usePrinter<PrintableQuotation>('Could not load the quotation')

    return(
        <>
            {/* Keeps the focus while it is off, for people who use the keyboard */}
            <Button type='button' variant='outline' disabled={isLoading || disabled} focusableWhenDisabled onClick={() => print(`/api/quotations/${id}`)}><RiPrinterLine data-icon='inline-start'/>Print quotation</Button>
            {paper && <PrintedQuotation quotation={paper} onDone={handleDone}/>}
        </>
    )
}
