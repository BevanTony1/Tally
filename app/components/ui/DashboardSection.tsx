import { Suspense } from 'react'
import { DashboardCard, DashboardCardContent } from './DashboardCard'
import { DashboardSectionSkeleton } from './Skeletons'
import { getSectionData } from '@/app/lib/dashboard-data'

type SectionPage = { id: number, name: string, route: string }

async function SectionContent({ page }: { page: SectionPage }){
    return <DashboardCardContent data={await getSectionData(page)} route={page.route}/>
}

type DashboardSectionProps = {
    title: string
    page: SectionPage
    className?: string
}

export default function DashboardSection({ title, page, className }: DashboardSectionProps){
    return(
        <DashboardCard title={title || page.name} route={page.route} className={className}>
            <Suspense fallback={<DashboardSectionSkeleton/>}>
                <SectionContent page={page}/>
            </Suspense>
        </DashboardCard>
    )
}
