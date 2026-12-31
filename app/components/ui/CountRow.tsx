'use client'
import type { KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
import CountDifferenceBadge from './CountDifferenceBadge'
import { TableIndexCell } from './TableIndex'
import { units } from '@/app/lib/item-options'
import type { CountSheetData } from '@/app/lib/list-data'

export type CountDraft = {
    // What was typed, and what was saved when typing started. Both are left out when there is only a message about what is saved now.
    text?: undefined
    seen?: undefined
    isSaving?: undefined
    message: string
    canRetry?: undefined
} | {
    text: string
    seen: { counted: string | null }
    isSaving?: boolean
    // Why it isn't saved
    message?: string
    canRetry?: boolean
}

type CountRowProps = {
    index: number
    line: CountSheetData['lines'][number]
    draft?: CountDraft
    inputId: string
    canCount: boolean
    onType: (text: string) => void
    onLeave: () => void
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
    onRetry: () => void
}

export default function CountRow({ index, line, draft, inputId, canCount, onType, onLeave, onKeyDown, onRetry }: CountRowProps){
    const isTyping = draft?.text !== undefined
    const messageId = `${inputId}-message`
    const result = draft?.isSaving ? 'Saving...' : isTyping ? 'Not saved' : line.difference === null ? 'Not counted' : <CountDifferenceBadge difference={line.difference}/>

    return(
        <TableRow>
            <TableIndexCell index={index}/>
            <TableCell className='min-w-36 whitespace-normal wrap-anywhere'>
                <span className='block font-medium'>{line.item}</span>
                <span className='block text-xs text-muted-foreground'>{line.sku} · {units[line.unit].label}</span>
            </TableCell>
            <TableCell className='whitespace-normal'>
                {canCount ? (
                    <Input
                      id={inputId}
                      type='text'
                      inputMode='decimal'
                      autoComplete='off'
                      maxLength={14}
                      className='w-24 tabular-nums'
                      aria-label={`Counted of ${line.item}`}
                      aria-invalid={draft?.message !== undefined}
                      aria-describedby={draft?.message ? messageId : undefined}
                      // Not disabled, because that would lose the focus
                      readOnly={draft?.isSaving}
                      value={draft?.text ?? line.counted ?? ''}
                      onChange={(event) => onType(event.target.value)}
                      onBlur={onLeave}
                      onKeyDown={onKeyDown}
                    />
                ) : <span className='tabular-nums'>{line.counted}</span>}
                {/* On a phone the next columns are off the screen */}
                {canCount && (isTyping || line.difference !== null) && <div className='mt-1 text-xs text-muted-foreground md:hidden'>{result}</div>}
                {draft?.message && (
                    <div className='mt-1 flex max-w-56 flex-wrap items-center gap-2'>
                        <p id={messageId} role='alert' className='text-sm text-red-500 wrap-anywhere'>{draft.message}</p>
                        {draft.canRetry && <Button type='button' size='sm' variant='outline' onClick={onRetry}>Try again</Button>}
                    </div>
                )}
            </TableCell>
            <TableCell className='text-muted-foreground'>{result}</TableCell>
            {/* About what is saved, so not while something else is typed */}
            <TableCell className='text-right tabular-nums'>{!isTyping && line.expected}</TableCell>
            <TableCell className='max-w-48 truncate text-muted-foreground'>{!isTyping && line.countedBy}</TableCell>
        </TableRow>
    )
}
