import { Suspense } from 'react'
import DashboardForm from '@/app/components/ui/DashboardForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getDashboard, getPages, verifyAdmin } from '@/app/lib/dal'
import { figureNames, figures } from '@/app/lib/dashboard-figures'
import { canShowOnDashboard } from '@/app/lib/page-routes'

async function EditDashboardContent(){
    await verifyAdmin()
    const [{ columns, sections }, pages] = await Promise.all([getDashboard(), getPages()])
    return(
        <DashboardForm
          dashboard={{ columns, sections: sections.map(({ figure, title, width, height, page }) => ({ pageId: page.id, figure, title, width, height })) }}
          choices={[
              ...pages.filter((page) => canShowOnDashboard(page, '')).map(({ id, name, route, icon }) => ({ pageId: id, figure: '', name, icon, page: { name, route } })),
              // A figure can only be there while its page is
              ...figureNames.flatMap((figure) => pages.filter((page) => canShowOnDashboard(page, figure)).map(({ id, name, route }) => ({ pageId: id, figure, name: figures[figure].label, icon: figures[figure].icon, page: { name, route } })))
          ]}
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
