import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAmounts } from './CurrencyProvider'
import SectionTable from './SectionTable'
import { DashboardSectionSkeleton } from './Skeletons'
import type { SectionData, SectionTotal } from '@/app/lib/dashboard-grid'
import { cn } from '@/lib/utils'

// The look of a section, for the dashboard itself and for the preview while editing

type DashboardCardProps = {
    title: string
    route: string
    className?: string
    children: ReactNode
}

export function DashboardCard({ title, route, className, children }: DashboardCardProps){
    return(
        // The space at the bottom keeps the rounded corners from cutting off the scrollbar
        <Card className={cn('gap-2 pb-2', className)}>
            <CardHeader>
                <CardTitle className='min-w-0 truncate' title={title}>{title}</CardTitle>
                <CardAction>
                    <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={route}/>} aria-label={`Open ${title}`}>Open</Button>
                </CardAction>
            </CardHeader>
            <div className='min-h-0 flex-1 overflow-y-auto'>{children}</div>
        </Card>
    )
}

function SectionTotals({ totals }: { totals: SectionTotal[] }){
    const showAmount = useAmounts()
    return(
        <dl className='flex flex-wrap gap-x-8 gap-y-2 px-(--card-spacing)'>
            {totals.map(({ label, value, isAmount }) => (
                <div key={label} className='grid gap-0.5'>
                    <dt className='text-sm text-muted-foreground'>{label}</dt>
                    <dd className='text-2xl font-semibold'>{isAmount ? showAmount(value) : value}</dd>
                </div>
            ))}
        </dl>
    )
}

export function DashboardCardContent({ data, route, title, height }: { data: SectionData, route: string, title: string, height: number }){
    if(data.columns.length === 0) return <CardContent className='text-muted-foreground'>This page has nothing to show yet.</CardContent>
    // Totals take the room of the search and the page buttons, until the section is higher
    const table = <SectionTable data={data} route={route} title={title} isCompact={height <= (data.totals === undefined ? 1 : 2)}/>
    return(
        <Suspense fallback={<DashboardSectionSkeleton/>}>
            {data.totals === undefined ? table : height === 1 ? <SectionTotals totals={data.totals}/> : (
                <div className='flex h-full flex-col gap-3'>
                    <SectionTotals totals={data.totals}/>
                    <div className='min-h-0 flex-1'>{table}</div>
                </div>
            )}
        </Suspense>
    )
}
