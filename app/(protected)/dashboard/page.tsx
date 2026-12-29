import { Suspense } from 'react'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import DashboardSection from '@/app/components/ui/DashboardSection'
import FormHeader from '@/app/components/ui/FormHeader'
import { DashboardSkeleton } from '@/app/components/ui/Skeletons'
import { gridClass, sectionClass } from '@/app/lib/dashboard-grid'
import { getDashboard, getUserData } from '@/app/lib/dal'
import { canManagePages } from '@/app/lib/roles'

async function DashboardContent(){
    const [user, { columns, sections }] = await Promise.all([getUserData(), getDashboard()])
    const canEdit = canManagePages(user?.role)

    return(
        <div className='flex flex-col gap-6'>
            <FormHeader title='Dashboard' description={user && `Hello! ${user.name}`}>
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
                            {sections.map((section) => <DashboardSection key={section.page.id} title={section.title} page={section.page} className={sectionClass(section.width, section.height, columns)}/>)}
                        </div>
                    </div>
                )}
        </div>
    )
}

export default function Dashboard(){
    return(
        <Suspense fallback={<DashboardSkeleton/>}>
            <DashboardContent/>
        </Suspense>
    )
}
