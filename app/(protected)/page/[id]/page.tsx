import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import PageSettingsForm from '@/app/components/ui/PageSettingsForm'
import { PageSettingsSkeleton } from '@/app/components/ui/Skeletons'
import { isBuiltInRoute } from '@/app/lib/page-routes'
import { getFields, getPages } from '@/app/lib/dal'

async function PageSettingsContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const page = (await getPages()).find((page) => String(page.id) === id)
    if(!page) notFound()
    const fields = isBuiltInRoute(page.route) ? undefined : await getFields(page.id)
    // The key starts a fresh form once something was saved
    return <PageSettingsForm key={JSON.stringify([page.type, fields])} page={{ id: page.id, name: page.name, route: page.route, type: page.type }} fields={fields}/>
}

export default function PageSettings({ params }: PageProps<'/page/[id]'>){
    return(
        <Suspense fallback={<PageSettingsSkeleton/>}>
            <PageSettingsContent params={params}/>
        </Suspense>
    )
}
