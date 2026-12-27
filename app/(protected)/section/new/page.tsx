import { Suspense } from 'react'
import SectionForm from '@/app/components/ui/SectionForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getSections, verifyAdmin } from '@/app/lib/dal'

async function NewSectionContent(){
    await verifyAdmin()
    const sections = await getSections()
    // The key starts a fresh form once a section was created
    return <SectionForm key={sections.length}/>
}

export default function NewSection(){
    return(
        <Suspense fallback={<FormSkeleton fields={1}/>}>
            <NewSectionContent/>
        </Suspense>
    )
}
