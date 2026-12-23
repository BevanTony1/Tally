import { Suspense } from 'react'
import PageView from '@/app/components/ui/PageView'
import { PageViewSkeleton } from '@/app/components/ui/Skeletons'

export default function Todo({ searchParams }: PageProps<'/todo'>){
    return(
        <Suspense fallback={<PageViewSkeleton/>}>
            <PageView path='/todo' searchParams={searchParams}/>
        </Suspense>
    )
}
