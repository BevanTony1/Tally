import { Suspense } from 'react'
import PageForm from '@/app/components/ui/PageForm'
import { PageFormSkeleton } from '@/app/components/ui/Skeletons'
import { getPages, getSections, verifyAdmin } from '@/app/lib/dal'

async function NewPageContent(){
    await verifyAdmin()
    const [sections, pages] = await Promise.all([getSections(), getPages()])
    // The key starts a fresh form once a page was created
    return <PageForm key={pages.at(-1)?.id} sections={sections}/>
}

export default function NewPage(){
    return(
        <Suspense fallback={<PageFormSkeleton/>}>
            <NewPageContent/>
        </Suspense>
    )
}
