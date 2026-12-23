import { Suspense } from 'react'
import PageView from '@/app/components/ui/PageView'
import { PageViewSkeleton } from '@/app/components/ui/Skeletons'

async function SlugContent({ params, searchParams }: PageProps<'/[...slug]'>){
    const { slug } = await params
    return <PageView path={`/${slug.join('/')}`} searchParams={searchParams}/>
}

// Every route that has no page.tsx of its own
export default function SlugPage({ params, searchParams }: PageProps<'/[...slug]'>){
    return(
        <Suspense fallback={<PageViewSkeleton/>}>
            <SlugContent params={params} searchParams={searchParams}/>
        </Suspense>
    )
}
