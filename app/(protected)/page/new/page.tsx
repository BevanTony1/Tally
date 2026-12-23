import { Suspense } from 'react'
import PageForm from '@/app/components/ui/PageForm'
import { PageFormSkeleton } from '@/app/components/ui/Skeletons'
import { getTitles } from '@/app/lib/dal'

async function NewPageContent(){
    const titles = await getTitles()
    return <PageForm titles={titles}/>
}

export default function NewPage(){
    return(
        <Suspense fallback={<PageFormSkeleton/>}>
            <NewPageContent/>
        </Suspense>
    )
}
