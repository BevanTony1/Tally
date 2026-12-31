'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import PrintedReceipt from '@/app/components/ui/PrintedReceipt'
import type { Receipt, ReceiptType } from '@/app/lib/receipt-options'

// Loads a receipt and opens the print window of the browser with it.
// Put paper somewhere on the screen. It is only visible in print, instead of everything else.
export function useReceiptPrinter(){
    const [receipt, setReceipt] = useState<Receipt | null>(null)
    const [isLoading, setIsLoading] = useState(false)
    // Also stops a second press from before the button is off
    const request = useRef<AbortController>(null)

    // Nothing to print anymore once the button is gone
    useEffect(() => () => {
        request.current?.abort()
        request.current = null
    }, [])

    const print = async (type: ReceiptType, id: number) => {
        if(request.current) return
        const controller = request.current = new AbortController()
        setIsLoading(true)
        // The one before can still be there, when the button was pressed without a click or key, like by a screen reader. A new one prints again.
        setReceipt(null)
        try {
            const response = await fetch(`/api/receipts/${type}/${id}`, { signal: controller.signal })
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- not a page, it signs out and goes to one
            if(response.status === 401) return window.location.assign('/api/session/expired')
            if(!response.ok) throw new Error('Could not load the receipt')
            const loaded: Receipt = await response.json()
            if(!controller.signal.aborted) setReceipt(loaded)
        } catch {
            if(!controller.signal.aborted) toast.error('Could not load the receipt. Try again.')
        } finally {
            if(!controller.signal.aborted){
                request.current = null
                setIsLoading(false)
            }
        }
    }
    const handleDone = useCallback(() => setReceipt(null), [])

    return { print, isLoading, paper: receipt && <PrintedReceipt receipt={receipt} onDone={handleDone}/> }
}
