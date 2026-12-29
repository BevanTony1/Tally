import { Suspense } from 'react'
import EntryScreen from '@/app/components/ui/EntryScreen'
import PageView from '@/app/components/ui/PageView'
import { PageViewSkeleton } from '@/app/components/ui/Skeletons'

export default function Settings(){
    return(
        <Suspense fallback={<PageViewSkeleton/>}>
            <EntryScreen>
                <Suspense fallback={<PageViewSkeleton/>}>
                    <PageView path='/settings'/>
                </Suspense>
            </EntryScreen>
        </Suspense>
    )
}
