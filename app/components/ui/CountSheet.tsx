'use client'
import { useLayoutEffect, useRef, useState, useTransition, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { unstable_rethrow } from 'next/navigation'
import { RiSearchLine } from '@remixicon/react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import CountFilter from './CountFilter'
import CountRow, { type CountDraft } from './CountRow'
import DeleteCountButton from './DeleteCountButton'
import FinishCountButton from './FinishCountButton'
import FormHeader from './FormHeader'
import ShowMoreButton from './ShowMoreButton'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexHead } from './TableIndex'
import { saveCounted } from '@/app/actions/counts'
import { hasBarcodeLike, isScanned } from '@/app/lib/barcode-options'
import { countFilterNames, countStep, matchesCountFilter, scopeLabel, summarizeLines } from '@/app/lib/count-options'
import type { CountSheetData } from '@/app/lib/list-data'
import type { PageAccess } from '@/app/lib/page-access'
import { changeList, listKeys, useList } from '@/hooks/use-list'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { toSearchText } from '@/hooks/use-table-search'

type Line = CountSheetData['lines'][number]

const inputId = (lineId: number) => `counted-${lineId}`

function focusInput(id: string){
    const input = document.getElementById(id)
    if(input instanceof HTMLInputElement){
        input.focus()
        input.select()
    }
}

export default function CountSheet({ count, access }: { count: CountSheetData, access: PageAccess }){
    const listKey = listKeys.count(count.id)
    const { reload } = useList<CountSheetData>(listKey)
    // What was typed and isn't saved yet, by the id of the line. They stay here when a search hides their row.
    const [drafts, setDrafts] = useState<Record<number, CountDraft>>({})
    const [query, setQuery] = useState('')
    const [searchMessage, setSearchMessage] = useState('')
    const [filter, setFilter] = useSavedFilter(count.userId, `count-${count.id}`, countFilterNames, 'all')
    // Filled in since the filter was chosen. They stay on screen, so the difference can be read.
    const [touched, setTouched] = useState<ReadonlySet<number>>(new Set())
    const [limit, setLimit] = useState(countStep)
    const [, startSaving] = useTransition()
    // Known right away, because leaving a field can follow Enter before the screen is updated
    const saving = useRef(new Set<number>())
    // Whether the field was reached by scanning. Then Enter goes back to scan the next one.
    const hasScanned = useRef(false)

    // Next.js keeps a page for a while after leaving it. Coming back starts without a search, like in the lists.
    useLayoutEffect(() => () => {
        setQuery('')
        setSearchMessage('')
    }, [])

    const { counted, differences } = summarizeLines(count.lines)
    const unsaved = Object.keys(drafts).length
    const text = toSearchText(query.trim())
    const matchesName = (line: Line) => toSearchText(line.item).includes(text) || toSearchText(line.sku).includes(text)
    const results = count.lines.filter((line) => (
        // What went wrong stays on screen, also when the next item was scanned already
        drafts[line.id]?.message || (matchesCountFilter(line, filter) || touched.has(line.id) || drafts[line.id]) && (text === '' || matchesName(line) || hasBarcodeLike(line, text))
    ))
    // The scanned item comes before the ones that only have the code as a part of theirs
    if(text !== '') results.sort((first, second) => Number(isScanned(second, query)) - Number(isScanned(first, query)))

    const showFrom = (change: () => void) => {
        change()
        setLimit(countStep)
        setSearchMessage('')
    }

    const changeDraft = (lineId: number, draft: CountDraft | null) => setDrafts((drafts) => {
        const others = { ...drafts }
        delete others[lineId]
        return draft ? { ...others, [lineId]: draft } : others
    })

    const handleType = (line: Line, typed: string) => {
        setTouched((ids) => ids.has(line.id) ? ids : new Set(ids).add(line.id))
        // Remembers what was there when typing started, to notice when someone else fills it in meanwhile
        changeDraft(line.id, { text: typed, seen: drafts[line.id]?.seen ?? line.version })
    }

    const handleLeave = (line: Line) => {
        const draft = drafts[line.id]
        // What wasn't accepted waits for another number, or for Try again
        if(!draft?.message) save(line)
        // Only a message about what is saved now, so it was read
        else if(!draft.seen) changeDraft(line.id, null)
    }

    const save = (line: Line) => {
        const draft = drafts[line.id]
        if(!draft?.seen || saving.current.has(line.id)) return
        saving.current.add(line.id)
        changeDraft(line.id, { ...draft, isSaving: true, message: undefined })
        startSaving(async () => {
            try {
                const { message, line: saved } = await saveCounted(count.id, line.id, draft.text, draft.seen)
                if(saved) await changeList<CountSheetData>(listKey, (data) => ({ ...data, lines: data.lines.map((other) => other.id === saved.id ? saved : other) }))
                // With what is saved now, the field shows that. Otherwise it keeps what was typed.
                changeDraft(line.id, !message ? null : saved ? { message } : { ...draft, message })
                // It can be finished or deleted, or the item is gone
                if(message) reload()
            } catch (error) {
                changeDraft(line.id, { ...draft, message: 'Not saved.', canRetry: true })
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
            } finally {
                saving.current.delete(line.id)
            }
        })
    }

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, line: Line) => {
        // What is being saved can't be taken back
        if(event.key === 'Escape' && !saving.current.has(line.id)) return changeDraft(line.id, null)
        if(event.key !== 'Enter') return
        event.preventDefault()
        save(line)
        if(hasScanned.current) return focusInput('count-search')
        const nextIndex = results.indexOf(line) + 1
        if(nextIndex === results.length) return event.currentTarget.select()
        // The next one has to be on the screen first
        if(nextIndex >= limit) flushSync(() => setLimit(limit + countStep))
        focusInput(inputId(results[nextIndex].id))
    }

    // A scanner types the code and presses Enter
    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if(event.key !== 'Enter' || text === '') return
        event.preventDefault()
        // Also the ones the filter hides
        const line = count.lines.find((line) => isScanned(line, query)) ?? (results.length === 1 && matchesName(results[0]) ? results[0] : undefined)
        if(!line){
            // Selected, so the next scan replaces it
            event.currentTarget.select()
            return setSearchMessage(results.length === 0 ? `Nothing found for "${query.trim()}" in this count.` : results.length === 1 ? 'This is only a part of a barcode, so choose the item if it is the right one.' : 'More than one item matches, so choose the right one.')
        }
        flushSync(() => {
            setSearchMessage('')
            setTouched((ids) => new Set(ids).add(line.id))
        })
        focusInput(inputId(line.id))
        hasScanned.current = true
    }

    const canCount = access.canCreate
    const emptyText = count.lines.length === 0 ? 'The items of this count were deleted.' : text !== '' ? 'No items match your search.' : filter === 'open' ? 'Everything is counted.' : 'No differences so far.'

    return(
        <div className='flex flex-col gap-4'>
            <FormHeader
              title={`Stock count #${count.id}`}
              description={
                  <>
                      <p className='wrap-anywhere'>{[...(count.showLocation ? [count.location] : []), scopeLabel(count.category), ...(count.note ? [count.note] : [])].join(' · ')}</p>
                      <p role='status' className='tabular-nums'>{counted} of {count.lines.length} counted, {differences === 1 ? '1 difference' : `${differences} differences`}{unsaved > 0 && `, ${unsaved} not saved yet`}</p>
                  </>
              }
            >
                {access.canDelete && <DeleteCountButton countId={count.id} disabled={!count.hasEveryItem}/>}
                {access.canEdit && <FinishCountButton count={count} disabled={!count.hasEveryItem || Object.values(drafts).some((draft) => draft.seen)}/>}
            </FormHeader>
            {canCount && <p className='text-sm text-muted-foreground'>Fill in what is on the shelf, and press Enter. Fill in 0 when there is none, and leave empty what you didn&apos;t count.</p>}
            {!count.hasEveryItem && (access.canEdit || access.canDelete) && <p className='text-sm text-muted-foreground'>This count has items you can&apos;t see, so someone else has to finish or delete it.</p>}
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <InputGroup className='max-w-md'>
                    <InputGroupAddon><RiSearchLine/></InputGroupAddon>
                    <InputGroupInput id='count-search' type='search' autoComplete='off' placeholder='Search by name, SKU or barcode, or scan...' aria-label='Search items' value={query} onFocus={() => { hasScanned.current = false }} onChange={(event) => showFrom(() => setQuery(event.target.value))} onKeyDown={handleSearchKeyDown}/>
                </InputGroup>
                <CountFilter value={filter} onChange={(filter) => showFrom(() => { setFilter(filter); setTouched(new Set()) })}/>
            </div>
            <p role='status' className='text-sm text-red-500 wrap-anywhere empty:hidden'>{searchMessage}</p>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Item</TableHead>
                            <TableHead>Counted</TableHead>
                            <TableHead>Difference</TableHead>
                            <TableHead className='text-right'>Expected</TableHead>
                            <TableHead>Counted by</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.slice(0, limit).map((line, index) => (
                            <CountRow
                              key={line.id}
                              index={index}
                              line={line}
                              draft={drafts[line.id]}
                              inputId={inputId(line.id)}
                              canCount={canCount}
                              onType={(text) => handleType(line, text)}
                              onLeave={() => handleLeave(line)}
                              onKeyDown={(event) => handleKeyDown(event, line)}
                              onRetry={() => save(line)}
                            />
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={6}>{emptyText}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
            <ShowMoreButton total={results.length} limit={limit} onChange={setLimit}/>
        </div>
    )
}
