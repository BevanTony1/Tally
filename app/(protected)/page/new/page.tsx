import { Suspense } from 'react'
import PageForm from '@/app/components/ui/PageForm'
import { PageFormSkeleton } from '@/app/components/ui/Skeletons'
import { getPages, getTitles } from '@/app/lib/dal'

async function NewPageContent(){
    const [titles, pages] = await Promise.all([getTitles(), getPages()])
    // The key starts a fresh form once a page was created
    return <PageForm key={pages.at(-1)?.id} titles={titles}/>
}

export default function NewPage(){
    return(
        <Suspense fallback={<PageFormSkeleton/>}>
            <NewPageContent/>
        </Suspense>
    )
}
