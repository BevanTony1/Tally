import { Suspense } from 'react'
import PageView from '@/app/components/ui/PageView'
import { PageViewSkeleton } from '@/app/components/ui/Skeletons'

export default function Settings({ searchParams }: PageProps<'/settings'>){
    return(
        <Suspense fallback={<PageViewSkeleton/>}>
            <PageView path='/settings' searchParams={searchParams}/>
        </Suspense>
    )
}
