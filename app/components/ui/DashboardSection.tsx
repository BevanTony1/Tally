import type { CSSProperties } from 'react'
import { DashboardCard, DashboardCardContent } from './DashboardCard'
import DashboardFigure from './DashboardFigures'
import { isFigureName, sectionName } from '@/app/lib/dashboard-figures'
import { listKeys } from '@/hooks/use-list'
import { cn } from '@/lib/utils'

type DashboardSectionProps = {
    section: { title: string, figure: string, height: number }
    page: { id: number, name: string, route: string }
    // Its place in the grid, from getSectionAreas
    area: { className: string, style: CSSProperties }
}

// A section with what it shows, for the dashboard itself and for the preview while editing
export default function DashboardSection({ section: { title: ownTitle, figure, height }, page, area }: DashboardSectionProps){
    const title = ownTitle.trim() || sectionName(figure, page)
    return(
        <div className={cn('min-w-0', area.className)} style={area.style}>
            {isFigureName(figure)
                ? <DashboardFigure figure={figure} title={title} height={height} className='h-full'/>
                : (
                    <DashboardCard title={title} route={page.route} className='h-full'>
                        <DashboardCardContent listKey={listKeys.dashboardSection(page.id)} route={page.route} title={title} height={height}/>
                    </DashboardCard>
                )}
        </div>
    )
}
