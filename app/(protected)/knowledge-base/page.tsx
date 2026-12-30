import { Suspense } from 'react'
import KnowledgeBaseScreen from '@/app/components/ui/KnowledgeBaseScreen'
import { HelpSkeleton } from '@/app/components/ui/Skeletons'

// The topic is in the address, which is only known in the browser
export default function KnowledgeBase(){
    return(
        <Suspense fallback={<HelpSkeleton/>}>
            <KnowledgeBaseScreen/>
        </Suspense>
    )
}
