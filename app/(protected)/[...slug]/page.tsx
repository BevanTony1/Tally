import { Suspense } from 'react'
import PageView from '@/app/components/ui/PageView'
import { PageViewSkeleton } from '@/app/components/ui/Skeletons'

async function SlugContent({ params }: { params: Promise<{ slug: string[] }> }){
    const { slug } = await params
    return <PageView path={`/${slug.join('/')}`}/>
}

// Every route that has no page.tsx of its own
export default function SlugPage({ params }: PageProps<'/[...slug]'>){
    return(
        <Suspense fallback={<PageViewSkeleton/>}>
            <SlugContent params={params}/>
        </Suspense>
    )
}
