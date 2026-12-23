import { Suspense } from 'react'
import PageView from '@/app/components/ui/PageView'
import { PageViewSkeleton } from '@/app/components/ui/Skeletons'

export default function Todo(){
    return(
        <Suspense fallback={<PageViewSkeleton/>}>
            <PageView path='/todo'/>
        </Suspense>
    )
}
