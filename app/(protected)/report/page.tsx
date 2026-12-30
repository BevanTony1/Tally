import { Suspense } from 'react'
import ReportScreen from '@/app/components/ui/ReportScreen'
import { ReportSkeleton } from '@/app/components/ui/Skeletons'

// The filters are in the address, which is only known in the browser
export default function Reports(){
    return(
        <Suspense fallback={<ReportSkeleton/>}>
            <ReportScreen/>
        </Suspense>
    )
}
