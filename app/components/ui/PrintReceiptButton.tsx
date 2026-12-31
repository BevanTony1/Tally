'use client'
import { RiPrinterLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import type { ReceiptType } from '@/app/lib/receipt-options'
import { useReceiptPrinter } from '@/hooks/use-receipt-printer'

export default function PrintReceiptButton({ type, id }: { type: ReceiptType, id: number }){
    const { print, isLoading, paper } = useReceiptPrinter()

    return(
        <>
            {/* Keeps the focus while it is off, for people who use the keyboard */}
            <Button type='button' variant='outline' disabled={isLoading} focusableWhenDisabled onClick={() => print(type, id)}><RiPrinterLine data-icon='inline-start'/>Print receipt</Button>
            {paper}
        </>
    )
}
