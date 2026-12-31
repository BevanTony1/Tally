import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import ShiftForm from '@/app/components/ui/ShiftForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { openShift } from '@/app/actions/shifts'
import { db } from '@/db/index'
import { getLatestShiftId, getLocationOptions, verifyPageAccess } from '@/app/lib/dal'
import { shiftRoute } from '@/app/lib/shift-options'
import { selectOpenShift } from '@/app/lib/shifts'

async function NewShiftContent(){
    const { userId } = await verifyPageAccess(shiftRoute, 'canCreate')
    const [open, locations, latestId] = await Promise.all([selectOpenShift(db, userId), getLocationOptions(), getLatestShiftId()])
    // One at a time, so this is the one to continue with or to close
    if(open) redirect(`${shiftRoute}/${open.id}`)
    // The key starts a fresh form once a shift was opened
    return <ShiftForm key={latestId} action={openShift.bind(null, false)} locations={locations} shiftKey={randomUUID()}/>
}

export default function NewShift(){
    return(
        <Suspense fallback={<FormSkeleton fields={1}/>}>
            <NewShiftContent/>
        </Suspense>
    )
}
