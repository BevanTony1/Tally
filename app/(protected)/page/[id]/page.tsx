import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import FieldsEditor from '@/app/components/ui/FieldsEditor'
import PageSettingsForm from '@/app/components/ui/PageSettingsForm'
import { PageSettingsSkeleton } from '@/app/components/ui/Skeletons'
import { isBuiltInRoute } from '@/app/lib/page-routes'
import { getFields, getPages } from '@/app/lib/dal'

async function PageSettingsContent({ params }: { params: Promise<{ id: string }> }){
    const { id } = await params
    const page = (await getPages()).find((page) => String(page.id) === id)
    if(!page) notFound()
    return(
        <div className='flex flex-col gap-10'>
            <PageSettingsForm page={{ id: page.id, name: page.name, route: page.route, type: page.type }}/>
            {isBuiltInRoute(page.route)
                ? <p className='text-sm text-muted-foreground'>This page has its own screen in the code, so it doesn&apos;t use fields.</p>
                : <FieldsEditor pageId={page.id} fields={await getFields(page.id)}/>}
        </div>
    )
}

export default function PageSettings({ params }: PageProps<'/page/[id]'>){
    return(
        <Suspense fallback={<PageSettingsSkeleton/>}>
            <PageSettingsContent params={params}/>
        </Suspense>
    )
}
