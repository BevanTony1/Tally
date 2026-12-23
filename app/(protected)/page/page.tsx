import { Suspense } from 'react'
import PageList from '@/app/components/ui/PageList'
import { PageListSkeleton } from '@/app/components/ui/Skeletons'
import { getPages, getTitles } from '@/app/lib/dal'

async function PageListContent(){
    const [pages, titles] = await Promise.all([getPages(), getTitles()])
    return <PageList pages={pages} titles={titles}/>
}

export default function Page(){
    return(
        <Suspense fallback={<PageListSkeleton/>}>
            <PageListContent/>
        </Suspense>
    )
}
