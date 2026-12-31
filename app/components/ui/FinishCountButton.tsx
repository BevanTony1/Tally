'use client'
import { useState, useTransition } from 'react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { unstable_rethrow } from 'next/navigation'
import { finishCount } from '@/app/actions/counts'
import { isDifferent, summarizeLines } from '@/app/lib/count-options'
import type { CountSheetData } from '@/app/lib/list-data'
import { listKeys, refreshList } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

const itemsText = (count: number) => count === 1 ? '1 item' : `${count} items`

type FinishCountButtonProps = {
    count: CountSheetData
    disabled?: boolean
}

export default function FinishCountButton({ count, disabled }: FinishCountButtonProps){
    const today = useToday()
    const [open, setOpen] = useState(false)
    const [message, setMessage] = useState('')
    const [isFinishing, startFinishing] = useTransition()
    const { counted, differences } = summarizeLines(count.lines)
    const notCounted = count.lines.length - counted

    const handleFinish = () => {
        startFinishing(async () => {
            let message: string | undefined
            try {
                // What is on this screen, so nothing else changes than what is confirmed here
                const shown = Object.fromEntries(count.lines.flatMap(({ id, difference }) => isDifferent(difference) ? [[id, difference]] : []))
                message = (await finishCount(count.id, today ?? '', counted, shown)).message
            } catch (error) {
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
                message = 'There was no answer. Check your connection and try again.'
            }
            // Shows the finished count, or what changed meanwhile
            await refreshList(listKeys.count(count.id)).catch(() => {})
            startFinishing(() => setMessage(message ?? ''))
        })
    }

    return(
        // Stays open while finishing, so nothing can be filled in meanwhile
        <AlertDialog open={open} onOpenChange={(nextOpen) => { if(!isFinishing){ setOpen(nextOpen); setMessage('') } }}>
            <AlertDialogTrigger render={<Button disabled={disabled || counted === 0}/>}>Finish count</AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Finish this stock count?</AlertDialogTitle>
                    <AlertDialogDescription>
                        {differences === 0 ? 'Everything that was counted is exact, so no stock changes.' : `The stock of ${itemsText(differences)} changes to correct the differences.`}
                        {notCounted > 0 && ` ${itemsText(notCounted)} ${notCounted === 1 ? 'is not counted and keeps its' : 'are not counted and keep their'} stock.`}
                        {' '}This can&apos;t be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <p role='alert' className='text-sm text-red-500 wrap-anywhere empty:hidden'>{message}</p>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isFinishing}>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleFinish} disabled={isFinishing || today === null}>{isFinishing ? 'Finishing...' : 'Finish count'}</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
