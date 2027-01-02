'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

// Loads something to print. paper is what was loaded, until handleDone is called.
// Render it with a component that uses usePrintWindow.
export function usePrinter<T>(errorMessage: string){
    const [paper, setPaper] = useState<T | null>(null)
    const [isLoading, setIsLoading] = useState(false)
    // Also stops a second press from before the button is off
    const request = useRef<AbortController>(null)

    // Nothing to print anymore once the button is gone
    useEffect(() => () => {
        request.current?.abort()
        request.current = null
    }, [])

    const print = async (url: string) => {
        if(request.current) return
        const controller = request.current = new AbortController()
        setIsLoading(true)
        // The one before can still be there, when the button was pressed without a click or key, like by a screen reader. A new one prints again.
        setPaper(null)
        try {
            const response = await fetch(url, { signal: controller.signal })
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- not a page, it signs out and goes to one
            if(response.status === 401) return window.location.assign('/api/session/expired')
            if(!response.ok) throw new Error(errorMessage)
            const loaded: T = await response.json()
            if(!controller.signal.aborted) setPaper(loaded)
        } catch {
            if(!controller.signal.aborted) toast.error(`${errorMessage}. Try again.`)
        } finally {
            if(!controller.signal.aborted){
                request.current = null
                setIsLoading(false)
            }
        }
    }
    const handleDone = useCallback(() => setPaper(null), [])

    return { print, isLoading, paper, handleDone }
}
