'use client'
import { useSearchParams } from 'next/navigation'
import { RiDownloadLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ListError from './ListError'
import ReportFilterFields from './ReportFilters'
import ReportTable from './ReportTable'
import { ReportSkeleton } from './Skeletons'
import type { ReportOptionsData } from '@/app/lib/list-data'
import { getPeriodDays, parseReportFilters, reportNames, reports, toReportQuery, type ReportFilters } from '@/app/lib/report-options'
import { listKeys, useList } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

// The name of each filter in the address
export type FilterChanges = Partial<Record<'report' | 'period' | 'from' | 'to' | 'date' | 'item' | 'category' | 'location' | 'group', string | null>>

// Null takes a filter out. Reads the address itself, because useSearchParams can be a moment behind.
function changeFilters(changes: FilterChanges){
    const params = new URLSearchParams(window.location.search)
    for(const [name, value] of Object.entries(changes)){
        if(value === null) params.delete(name)
        else params.set(name, value)
    }
    window.history.replaceState(null, '', `?${params}`)
}

// Leaves out what can't be chosen, like an item in a bookmark that was deleted since
function keepKnown(filters: ReportFilters, { items, categories, locations, expenseCategories }: ReportOptionsData): ReportFilters {
    // Expenses have categories of their own, and no item or location
    if(filters.report === 'expenses') return { ...filters, itemId: null, locationId: null, category: expenseCategories?.find((category) => category === filters.category) ?? null }
    return {
        ...filters,
        itemId: items.some((item) => item.id === filters.itemId) ? filters.itemId : null,
        category: filters.category === '' || categories.some((category) => category === filters.category) ? filters.category : null,
        locationId: locations.some((location) => location.id === filters.locationId) ? filters.locationId : null
    }
}

export default function ReportScreen(){
    const params = useSearchParams()
    const today = useToday()
    const { data: options, hasFailed, isLoading, reload } = useList<ReportOptionsData>(listKeys.reportOptions)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!options || today === null) return <ReportSkeleton/>

    const shownReports = reportNames.filter((name) => name !== 'expenses' || options.expenseCategories !== null)
    const known = new URLSearchParams(params)
    // A bookmark can have a report that the role can't see anymore
    if(!shownReports.some((name) => name === known.get('report'))) known.delete('report')
    const filters = keepKnown(parseReportFilters(known), options)
    const { from, to } = getPeriodDays(filters, today)
    const isBackwards = filters.report !== 'value' && from !== '' && to !== '' && from > to
    const query = toReportQuery(filters, today)

    return(
        <Tabs value={filters.report} onValueChange={(report) => changeFilters({ report: String(report) })} className='gap-4'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
                {/* On a phone the tabs scroll sideways. Only sideways, or the line below a tab makes them scroll down too. */}
                <div className='max-w-full no-scrollbar overflow-x-auto overflow-y-hidden'>
                    <TabsList aria-label='Reports'>
                        {shownReports.map((name) => <TabsTrigger key={name} value={name}>{reports[name].label}</TabsTrigger>)}
                    </TabsList>
                </div>
                {isBackwards
                    ? <Button variant='outline' disabled><RiDownloadLine/>Export CSV</Button>
                    : <Button variant='outline' nativeButton={false} render={<a href={`/api/reports/export?${query}`}/>}><RiDownloadLine/>Export CSV</Button>}
            </div>
            <TabsContent value={filters.report} className='flex flex-col gap-4'>
                <ReportFilterFields filters={filters} options={options} today={today} onChange={changeFilters}/>
                {isBackwards
                    ? <p role='alert' className='text-sm text-red-500'>From can&apos;t be after To.</p>
                    : <ReportTable report={filters.report} query={query}/>}
            </TabsContent>
        </Tabs>
    )
}
