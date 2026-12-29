'use client'
import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { DashboardCard, DashboardCardContent } from './DashboardCard'
import { DashboardSectionSkeleton } from './Skeletons'
import { previewSections } from '@/app/actions/dashboard'
import { gridClass, sectionClass, type SectionData } from '@/app/lib/dashboard-grid'

type DashboardPreviewProps = {
    columns: number
    sections: { pageId: number, title: string, width: number, height: number }[]
    pages: { id: number, name: string, route: string }[]
}

// Shows the dashboard as it will be once it is saved
export default function DashboardPreview({ columns, sections, pages }: DashboardPreviewProps){
    // Null for pages that can't be shown anymore, like one that became a single form since this screen was opened
    const [data, setData] = useState<Record<number, SectionData | null>>({})
    const [hasError, setHasError] = useState(false)

    // Undo can bring back a section while the preview is open, so this isn't only done once
    const missing = sections.map((section) => section.pageId).filter((pageId) => data[pageId] === undefined).join()
    useEffect(() => {
        if(!missing) return
        let isCurrent = true
        const pageIds = missing.split(',').map(Number)
        previewSections(pageIds).then((loaded) => {
            if(!isCurrent) return
            setData((current) => ({ ...current, ...Object.fromEntries(pageIds.map((pageId) => [pageId, loaded[pageId] ?? null])) }))
            setHasError(false)
        }, () => {
            if(isCurrent) setHasError(true)
        })
        return () => { isCurrent = false }
    }, [missing])

    if(sections.length === 0){
        return <Card className='p-8 text-center text-muted-foreground'>There is nothing on the dashboard yet.</Card>
    }

    return(
        // Links don't open here, because that would leave the unsaved changes behind
        <div className='@container' onClickCapture={(event) => event.preventDefault()}>
            <div className={gridClass(columns)}>
                {sections.map((section) => {
                    const page = pages.find((page) => page.id === section.pageId)
                    const sectionData = data[section.pageId]
                    return page && sectionData !== null && (
                        <DashboardCard key={page.id} title={section.title.trim() || page.name} route={page.route} className={sectionClass(section.width, section.height, columns)}>
                            {sectionData
                                ? <DashboardCardContent data={sectionData} route={page.route} title={section.title.trim() || page.name} height={section.height}/>
                                : hasError
                                    ? <p className='px-(--card-spacing) text-red-500'>Could not load the preview.</p>
                                    : <DashboardSectionSkeleton/>}
                        </DashboardCard>
                    )
                })}
            </div>
        </div>
    )
}
