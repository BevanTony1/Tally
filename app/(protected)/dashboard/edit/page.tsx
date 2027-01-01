import { Suspense } from 'react'
import DashboardForm from '@/app/components/ui/DashboardForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getDashboard, getOpenPages, getPages, verifyAdmin } from '@/app/lib/dal'
import { figureNames, figures } from '@/app/lib/dashboard-figures'
import { canShowOnDashboard } from '@/app/lib/page-routes'

async function EditDashboardContent(){
    await verifyAdmin()
    const [{ columns, sections }, pages, openPages] = await Promise.all([getDashboard(), getPages(), getOpenPages()])
    const openIds = new Set(openPages.map((page) => page.id))
    return(
        <DashboardForm
          dashboard={{ columns, sections: sections.map(({ figure, title, column, width, height, page }) => ({ pageId: page.id, figure, title, column, width, height })) }}
          choices={[
              ...pages.filter((page) => canShowOnDashboard(page, '')).map(({ id, name, route, icon }) => ({ pageId: id, figure: '', name, icon, canOpen: openIds.has(id), page: { id, name, route } })),
              // A figure can only be there while its page is
              ...figureNames.flatMap((figure) => pages.filter((page) => canShowOnDashboard(page, figure)).map(({ id, name, route }) => ({ pageId: id, figure, name: figures[figure].label, icon: figures[figure].icon, canOpen: openIds.has(id), page: { id, name, route } })))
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
