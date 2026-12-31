'use client'
import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { DashboardCard } from './DashboardCard'
import DashboardSection from './DashboardSection'
import { DashboardSectionSkeleton } from './Skeletons'
import { previewSections } from '@/app/actions/dashboard'
import { sectionKey, type SectionSource } from '@/app/lib/dashboard-figures'
import { gridClass, sectionClass, type SectionData } from '@/app/lib/dashboard-grid'

type DashboardPreviewProps = {
    columns: number
    sections: (SectionSource & { title: string, width: number, height: number })[]
    choices: (SectionSource & { name: string, canOpen: boolean, page: { name: string, route: string } })[]
}

// Shows the dashboard as it will be once it is saved
export default function DashboardPreview({ columns, sections, choices }: DashboardPreviewProps){
    // The lists by page id. Null for pages that can't be shown anymore, like one that became a single form since this screen was opened.
    const [data, setData] = useState<Record<number, SectionData | null>>({})
    const [hasError, setHasError] = useState(false)

    // Undo can bring back a section while the preview is open, so this isn't only done once
    // The figures aren't in it. They load by themselves, so they don't wait for the lists.
    const missing = sections.filter((section) => section.figure === '').map((section) => section.pageId).filter((pageId) => data[pageId] === undefined).join()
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
                    const key = sectionKey(section)
                    const choice = choices.find((choice) => sectionKey(choice) === key)
                    const sectionData = section.figure === '' ? data[section.pageId] : null
                    // Like on the dashboard, nobody sees a section of a page they can't open
                    if(!choice?.canOpen || (section.figure === '' && sectionData === null)) return null
                    if(sectionData !== undefined) return <DashboardSection key={key} section={section} page={choice.page} data={sectionData} columns={columns}/>
                    return(
                        <DashboardCard key={key} title={section.title.trim() || choice.name} route={choice.page.route} className={sectionClass(section.width, section.height, columns)}>
                            {hasError ? <p className='px-(--card-spacing) text-red-500'>Could not load the preview.</p> : <DashboardSectionSkeleton/>}
                        </DashboardCard>
                    )
                })}
            </div>
        </div>
    )
}
