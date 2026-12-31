import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import CashForm from '@/app/components/ui/CashForm'
import CloseShiftForm from '@/app/components/ui/CloseShiftForm'
import ShiftDetails from '@/app/components/ui/ShiftDetails'
import ShiftNoteForm from '@/app/components/ui/ShiftNoteForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { closeShift, saveCashMovement, saveShiftNote } from '@/app/actions/shifts'
import { getLocationOptions, getShift, verifyPageAccess } from '@/app/lib/dal'
import { hasSeveralLocations } from '@/app/lib/location-options'
import { shiftRoute } from '@/app/lib/shift-options'

async function ShiftContent({ params }: { params: Promise<{ id: string }> }){
    const { access } = await verifyPageAccess(shiftRoute)
    const { id } = await params
    const [saved, locations] = await Promise.all([/^[1-9]\d{0,8}$/.test(id) ? getShift(Number(id)) : undefined, getLocationOptions()])
    if(!saved) notFound()
    const { updatedAt, ...shift } = saved
    const isClosed = shift.closedAt !== null

    return(
        <div className='flex flex-col gap-4'>
            <ShiftDetails
              shift={{
                  ...shift, openedAt: shift.openedAt.toISOString(), closedAt: shift.closedAt?.toISOString() ?? null,
                  movements: shift.movements.map((movement) => ({ ...movement, createdAt: movement.createdAt.toISOString() }))
              }}
              showLocation={hasSeveralLocations(locations)}
              showNote={isClosed && !access.canCreate}
            />
            {access.canCreate && !isClosed && (
                <>
                    <CloseShiftForm key={`close-${shift.id}`} action={closeShift.bind(null, shift.id)}/>
                    {/* The key starts a fresh form once something was saved */}
                    <CashForm key={`cash-${shift.id}-${shift.movements.at(-1)?.id}`} action={saveCashMovement.bind(null, shift.id)} movementKey={randomUUID()}/>
                </>
            )}
            {access.canCreate && isClosed && <ShiftNoteForm key={`note-${shift.id}-${updatedAt.getTime()}`} action={saveShiftNote.bind(null, shift.id)} note={shift.note}/>}
        </div>
    )
}

export default function Shift({ params }: PageProps<'/shift/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <ShiftContent params={params}/>
        </Suspense>
    )
}
