import { DashboardCard, DashboardCardContent } from './DashboardCard'
import DashboardFigure from './DashboardFigures'
import { isFigureName, sectionName } from '@/app/lib/dashboard-figures'
import { sectionClass } from '@/app/lib/dashboard-grid'
import { listKeys } from '@/hooks/use-list'

type DashboardSectionProps = {
    section: { title: string, figure: string, width: number, height: number }
    page: { id: number, name: string, route: string }
    columns: number
}

// A section with what it shows, for the dashboard itself and for the preview while editing
export default function DashboardSection({ section: { title: ownTitle, figure, width, height }, page, columns }: DashboardSectionProps){
    const title = ownTitle.trim() || sectionName(figure, page)
    const className = sectionClass(width, height, columns)
    if(isFigureName(figure)) return <DashboardFigure figure={figure} title={title} height={height} className={className}/>
    return(
        <DashboardCard title={title} route={page.route} className={className}>
            <DashboardCardContent listKey={listKeys.dashboardSection(page.id)} route={page.route} title={title} height={height}/>
        </DashboardCard>
    )
}
