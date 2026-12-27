import { Suspense } from 'react'
import DashboardForm from '@/app/components/ui/DashboardForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getDashboard, getPages, verifyAdmin } from '@/app/lib/dal'
import { canShowOnDashboard } from '@/app/lib/page-routes'

async function EditDashboardContent(){
    await verifyAdmin()
    const [{ columns, sections }, pages] = await Promise.all([getDashboard(), getPages()])
    return(
        <DashboardForm
          dashboard={{ columns, sections: sections.map(({ title, width, height, page }) => ({ pageId: page.id, title, width, height })) }}
          pages={pages.filter(canShowOnDashboard).map(({ id, name, route, icon }) => ({ id, name, route, icon }))}
        />
    )
}

export default function EditDashboard(){
    return(
        <Suspense fallback={<FormSkeleton fields={3} isUpdate/>}>
            <EditDashboardContent/>
        </Suspense>
    )
}
