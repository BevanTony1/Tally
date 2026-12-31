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
    choices: (SectionSource & { name: string, page: { name: string, route: string } })[]
}

// Shows the dashboard as it will be once it is saved
export default function DashboardPreview({ columns, sections, choices }: DashboardPreviewProps){
    // By the key of the section. Not shown when it can't be anymore, like a page that became a single form since this screen was opened, or when the user can't open the page.
    const [previews, setPreviews] = useState<Record<string, { isShown: boolean, data: SectionData | null }>>({})
    const [hasError, setHasError] = useState(false)

    // Undo can bring back a section while the preview is open, so this isn't only done once
    const missing = JSON.stringify(sections.filter((section) => previews[sectionKey(section)] === undefined).map(({ pageId, figure }) => ({ pageId, figure })))
    useEffect(() => {
        const sources = JSON.parse(missing) as SectionSource[]
        if(sources.length === 0) return
        let isCurrent = true
        previewSections(sources).then((loaded) => {
            if(!isCurrent) return
            setPreviews((current) => ({ ...current, ...Object.fromEntries(sources.map(sectionKey).map((key) => [key, { isShown: key in loaded, data: loaded[key] ?? null }])) }))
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
                    const preview = previews[key]
                    if(!choice || preview?.isShown === false) return null
                    if(preview) return <DashboardSection key={key} section={section} page={choice.page} data={preview.data} columns={columns}/>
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
