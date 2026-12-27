import { Suspense } from 'react'
import PageList from '@/app/components/ui/PageList'
import { PageListSkeleton } from '@/app/components/ui/Skeletons'
import { getPages, getSections, verifyAdmin } from '@/app/lib/dal'

async function PageListContent(){
    await verifyAdmin()
    const [pages, sections] = await Promise.all([getPages(), getSections()])
    return <PageList pages={pages} sections={sections}/>
}

export default function Page(){
    return(
        <Suspense fallback={<PageListSkeleton/>}>
            <PageListContent/>
        </Suspense>
    )
}
