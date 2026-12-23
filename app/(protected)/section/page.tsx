import { Suspense } from 'react'
import SectionList from '@/app/components/ui/SectionList'
import { SectionListSkeleton } from '@/app/components/ui/Skeletons'
import { getPagesBySection, verifyAdmin } from '@/app/lib/dal'

async function SectionListContent(){
    await verifyAdmin()
    return <SectionList sections={await getPagesBySection()}/>
}

export default function Section(){
    return(
        <Suspense fallback={<SectionListSkeleton/>}>
            <SectionListContent/>
        </Suspense>
    )
}
