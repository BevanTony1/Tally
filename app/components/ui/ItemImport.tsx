'use client'
import { useRef, useState, useTransition, type ChangeEvent } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { RiDownloadLine, RiFileExcel2Line } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ImportPreview from './ImportPreview'
import LocationField from './LocationField'
import { checkItems, importItems } from '@/app/actions/import-items'
import { importColumnNames, importColumns, maxImportRows, templateRoute, type ImportData, type ImportResult } from '@/app/lib/import-options'
import { hasSeveralLocations, type LocationOption } from '@/app/lib/location-options'
import { readSpreadsheet, SpreadsheetError, toImportData } from '@/app/lib/read-spreadsheet'
import { clearLists } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

type CheckedFile = {
    // A new one for each file, so its preview starts at the top
    id: number
    name: string
    data: ImportData
    results: ImportResult[]
    notes: string[]
}

const countText = (count: number, one: string, more: string) => count === 1 ? `1 ${one}` : `${count.toLocaleString('en')} ${more}`

type ItemImportProps = {
    locations: LocationOption[]
    canSeeCosts: boolean
}

export default function ItemImport({ locations, canSeeCosts }: ItemImportProps){
    const inputRef = useRef<HTMLInputElement>(null)
    const today = useToday()
    const [isReading, startReading] = useTransition()
    const [isImporting, startImporting] = useTransition()
    const [file, setFile] = useState<CheckedFile | null>(null)
    const [message, setMessage] = useState('')
    const [locationId, setLocationId] = useState('')
    const [needsLocation, setNeedsLocation] = useState(false)
    const isPending = isReading || isImporting

    const count = (status: ImportResult['status']) => file?.results.filter((result) => result.status === status).length ?? 0
    const newCount = count('new'), existingCount = count('existing'), mistakeCount = count('mistake')
    const stockIndex = file?.data.columns.indexOf('openingStock') ?? -1
    const hasOpeningStock = Boolean(file?.data.rows.some(({ cells }, index) => file.results[index].status === 'new' && Number(cells[stockIndex]) > 0))
    const canImport = newCount > 0 && mistakeCount === 0
    const showLocation = canImport && hasOpeningStock && hasSeveralLocations(locations)
    // It can be deleted while this is open
    const chosenLocation = locations.some((location) => String(location.id) === locationId) ? locationId : ''

    const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.target
        const chosen = input.files?.[0]
        if(!chosen) return
        setMessage('')
        setNeedsLocation(false)
        // What was on the screen is about another file
        setFile(null)
        startReading(async () => {
            try {
                const { rows, isGuess } = await readSpreadsheet(chosen)
                const { data, ignored, isCostIgnored } = toImportData(rows, canSeeCosts)
                const results = await checkItems(data)
                if(!results) throw new SpreadsheetError('This file can\'t be used. Save it again as CSV or .xlsx, and choose that one.')
                const notes = [
                    ignored.length > 0 && `Not used: ${ignored.join(', ')}.`,
                    isCostIgnored && 'The cost isn\'t used, because your role can\'t see costs.',
                    isGuess && 'Letters like ñ can be wrong. If they are, save the file as CSV UTF-8 or .xlsx.'
                ].filter((note) => note !== false)
                setFile({ id: Date.now(), name: chosen.name, data, results, notes })
            } catch (error) {
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
                setMessage(error instanceof SpreadsheetError ? error.message : 'Could not check the file. Choose it again.')
            } finally {
                // So the same file can be chosen again, after it was changed
                input.value = ''
            }
        })
    }

    const handleImport = () => {
        if(!file) return
        setMessage('')
        setNeedsLocation(showLocation && !chosenLocation)
        if(showLocation && !chosenLocation) return
        startImporting(async () => {
            clearLists()
            try {
                const problem = await importItems(file.data, showLocation ? chosenLocation : '', today ?? '')
                setMessage(problem.message)
                if(problem.results) setFile({ ...file, results: problem.results })
            } catch (error) {
                unstable_rethrow(error)
                setMessage('Could not tell whether it was imported. Import again, what is already there is skipped.')
            }
        })
    }

    const summary = file && [
        mistakeCount > 0 && countText(mistakeCount, 'row has a mistake', 'rows have a mistake'),
        newCount > 0 && countText(newCount, 'new item', 'new items'),
        existingCount > 0 && `${countText(existingCount, 'item is', 'items are')} already there and will be skipped`
    ].filter(Boolean).join(', ')

    return(
        <div className='flex flex-col gap-4'>
            <FormCard>
                <FormHeader title='Import items' description='Add many items at once from a CSV or Excel file.'>
                    <Button type='button' disabled={isPending || !canImport} onClick={handleImport}>
                        {isImporting ? 'Importing...' : canImport ? `Import ${countText(newCount, 'item', 'items')}` : 'Import'}
                    </Button>
                </FormHeader>
                <div className='grid max-w-prose gap-2 text-sm text-muted-foreground'>
                    <p>The first row has the names of the columns: {importColumnNames.filter((name) => name !== 'cost' || canSeeCosts).map((name) => importColumns[name].label).join(', ')}. Only Name and SKU are needed.</p>
                    <p>At most {maxImportRows.toLocaleString('en')} items at once. Of an Excel file, only the first sheet is used.</p>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                    <input ref={inputRef} type='file' accept='.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' tabIndex={-1} aria-hidden className='hidden' onChange={handleFile}/>
                    <Button type='button' variant='outline' disabled={isPending} onClick={() => inputRef.current?.click()}><RiFileExcel2Line/>{isReading ? 'Checking...' : file ? 'Choose another file' : 'Choose file'}</Button>
                    <Button variant='ghost' nativeButton={false} render={<a href={templateRoute}/>}><RiDownloadLine/>Download template</Button>
                </div>
                <div aria-live='polite' className='grid gap-2 text-sm empty:hidden'>
                    {message && <p className='text-red-500'>{message}</p>}
                    {file && (
                        <>
                            <p className='wrap-anywhere'><span className='font-medium'>{file.name}</span>: {summary}.</p>
                            {mistakeCount > 0 && <p>Nothing is imported until every row is right. Fix them in the spreadsheet, and choose the file again.</p>}
                            {file.notes.map((note) => <p key={note} className='text-muted-foreground wrap-anywhere'>{note}</p>)}
                            {canImport && <p className='text-muted-foreground'>Check the SKUs that start with a 0. A spreadsheet can leave those zeros out.</p>}
                        </>
                    )}
                </div>
                {showLocation && (
                    <div className='max-w-sm'>
                        <LocationField id='import-location' label='Opening stock at' locations={locations} value={chosenLocation} onChange={(id) => { setLocationId(id); setNeedsLocation(false) }}>
                            {needsLocation && <p role='alert' className='text-red-500 text-sm'>Choose a location</p>}
                        </LocationField>
                    </div>
                )}
            </FormCard>
            {file && <ImportPreview key={file.id} data={file.data} results={file.results}/>}
        </div>
    )
}
