import { DashboardCard, DashboardCardContent } from './DashboardCard'
import DashboardFigure from './DashboardFigures'
import { isFigureName, sectionName } from '@/app/lib/dashboard-figures'
import { sectionClass, type SectionData } from '@/app/lib/dashboard-grid'

type DashboardSectionProps = {
    section: { title: string, figure: string, width: number, height: number }
    page: { name: string, route: string }
    // Null for a figure that loads by itself
    data: SectionData | null
    columns: number
}

// A section with what it shows, for the dashboard itself and for the preview while editing
export default function DashboardSection({ section: { title: ownTitle, figure, width, height }, page, data, columns }: DashboardSectionProps){
    const title = ownTitle.trim() || sectionName(figure, page)
    const className = sectionClass(width, height, columns)
    if(data) return <DashboardCard title={title} route={page.route} className={className}><DashboardCardContent data={data} route={page.route} title={title} height={height}/></DashboardCard>
    return isFigureName(figure) && figure !== 'open_orders' && <DashboardFigure figure={figure} title={title} height={height} className={className}/>
}
