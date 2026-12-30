import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import SectionTable from './SectionTable'
import { DashboardSectionSkeleton } from './Skeletons'
import type { SectionData } from '@/app/lib/dashboard-grid'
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

export function DashboardCardContent({ data, route, title, height }: { data: SectionData, route: string, title: string, height: number }){
    if(data.columns.length === 0) return <CardContent className='text-muted-foreground'>This page has nothing to show yet.</CardContent>
    return <Suspense fallback={<DashboardSectionSkeleton/>}><SectionTable data={data} route={route} title={title} isCompact={height === 1}/></Suspense>
}
