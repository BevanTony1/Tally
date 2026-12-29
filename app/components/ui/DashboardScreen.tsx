'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DashboardCard, DashboardCardContent } from './DashboardCard'
import FormHeader from './FormHeader'
import ListError from './ListError'
import { DashboardSkeleton } from './Skeletons'
import { gridClass, sectionClass } from '@/app/lib/dashboard-grid'
import type { DashboardListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function DashboardScreen(){
    const { data, hasFailed, isLoading, reload } = useList<DashboardListData>(listKeys.dashboard)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <DashboardSkeleton/>
    const { userName, canEdit, columns, sections } = data

    return(
        <div className='flex flex-col gap-6'>
            <FormHeader title='Dashboard' description={`Hello! ${userName}`}>
                {canEdit && <Button variant='outline' nativeButton={false} render={<Link href='/dashboard/edit'/>}><RiPencilLine/> Edit dashboard</Button>}
            </FormHeader>
            {sections.length === 0
                ? (
                    <Card className='p-8 text-center text-muted-foreground'>
                        {canEdit ? 'No sections yet. Edit the dashboard to choose which pages to show.' : 'There is nothing on the dashboard yet.'}
                    </Card>
                )
                : (
                    <div className='@container'>
                        <div className={gridClass(columns)}>
                            {sections.map(({ title, width, height, page, data }) => (
                                <DashboardCard key={page.id} title={title || page.name} route={page.route} className={sectionClass(width, height, columns)}>
                                    <DashboardCardContent data={data} route={page.route} title={title || page.name} height={height}/>
                                </DashboardCard>
                            ))}
                        </div>
                    </div>
                )}
        </div>
    )
}
