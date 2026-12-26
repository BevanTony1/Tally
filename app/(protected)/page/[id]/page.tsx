import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import PageSettingsForm from '@/app/components/ui/PageSettingsForm'
import { PageSettingsSkeleton } from '@/app/components/ui/Skeletons'
import { getPages, verifyAdmin } from '@/app/lib/dal'

async function PageSettingsContent({ params }: { params: Promise<{ id: string }> }){
    await verifyAdmin()
    const { id } = await params
    const page = (await getPages()).find((page) => String(page.id) === id)
    if(!page) notFound()
    // The key starts a fresh form once something was saved
    return <PageSettingsForm key={page.type} page={{ id: page.id, name: page.name, route: page.route, type: page.type }}/>
}

export default function PageSettings({ params }: PageProps<'/page/[id]'>){
    return(
        <Suspense fallback={<PageSettingsSkeleton/>}>
            <PageSettingsContent params={params}/>
        </Suspense>
    )
}
