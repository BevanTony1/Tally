import { useEffect } from 'react'

// Opens the print window of the browser once the paper is ready. onDone is called when the user goes on after that.
// title is the name of the file when it is saved as PDF.
export function usePrintWindow(isReady: boolean, onDone: () => void, title?: string){
    useEffect(() => {
        if(!isReady) return
        const pageTitle = document.title
        // Later, so the page has its size, and so it opens once when React runs this twice in development
        const timer = setTimeout(() => {
            if(title) document.title = title
            window.print()
            // Not on afterprint, because on an iPhone that comes while the print window is still making its preview
            window.addEventListener('pointerdown', onDone)
            window.addEventListener('keydown', onDone)
        })
        return () => {
            clearTimeout(timer)
            if(title) document.title = pageTitle
            window.removeEventListener('pointerdown', onDone)
            window.removeEventListener('keydown', onDone)
        }
    }, [isReady, onDone, title])
}
