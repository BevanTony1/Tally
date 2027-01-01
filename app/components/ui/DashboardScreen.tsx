'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import DashboardSection from './DashboardSection'
import FormHeader from './FormHeader'
import ListError from './ListError'
import { DashboardSkeleton } from './Skeletons'
import { sectionKey } from '@/app/lib/dashboard-figures'
import { getSectionAreas, gridClass } from '@/app/lib/dashboard-grid'
import type { DashboardListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function DashboardScreen(){
    const { data, hasFailed, isLoading, reload } = useList<DashboardListData>(listKeys.dashboard)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <DashboardSkeleton/>
    const { userName, canEdit, columns, sections } = data
    const areas = getSectionAreas(sections, columns)

    return(
        <div className='flex flex-col gap-6'>
            <FormHeader title='Dashboard' description={`Hello! ${userName}`}>
                {canEdit && <Button variant='outline' nativeButton={false} render={<Link href='/dashboard/edit'/>}><RiPencilLine/> Edit dashboard</Button>}
            </FormHeader>
            {sections.length === 0
                ? (
                    <Card className='p-8 text-center text-muted-foreground'>
                        {canEdit ? 'No sections yet. Edit the dashboard to choose what it shows.' : 'There is nothing on the dashboard yet.'}
                    </Card>
                )
                : (
                    <div className='@container'>
                        <div className={gridClass(columns)}>
                            {sections.map(({ page, ...section }, index) => (
                                <DashboardSection key={sectionKey({ pageId: page.id, figure: section.figure })} section={section} page={page} area={areas[index]}/>
                            ))}
                        </div>
                    </div>
                )}
        </div>
    )
}
