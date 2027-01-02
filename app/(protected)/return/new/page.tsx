import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import ReturnForm from '@/app/components/ui/ReturnForm'
import ReturnSaleForm from '@/app/components/ui/ReturnSaleForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createReturn } from '@/app/actions/returns'
import { db } from '@/db/index'
import { getLatestReturnId, getLocationOptions, getReturnableSale, verifyPageAccess } from '@/app/lib/dal'
import { selectPaymentOptions } from '@/app/lib/payment-methods'
import { returnRoute } from '@/app/lib/return-options'
import { selectOpenShift } from '@/app/lib/shifts'

async function NewReturnContent({ searchParams }: { searchParams: PageProps<'/return/new'>['searchParams'] }){
    const { userId } = await verifyPageAccess(returnRoute, 'canCreate')
    const { sale: param } = await searchParams
    const text = typeof param === 'string' ? param.trim() : ''
    if(text === '') return <ReturnSaleForm/>

    // People write it like the app shows it, with a # in front
    const saleId = /^#?([1-9]\d{0,8})$/.exec(text)?.[1]
    const [sale, locations, latestId, shift] = await Promise.all([saleId ? getReturnableSale(Number(saleId)) : undefined, getLocationOptions(), getLatestReturnId(), selectOpenShift(db, userId)])
    // The key starts over for another number
    if(!sale) return <ReturnSaleForm key={text} number={text} message='There is no sale with this number.'/>
    if(sale.lines.every((line) => Number(line.remaining) === 0)) return <ReturnSaleForm key={text} number={text} message={`Everything of sale #${sale.id} came back already.`}/>

    // What the sale was paid with can also be switched off since
    const methods = await selectPaymentOptions(db, 'forSales', sale.payments.map(({ method }) => method))
    // The key starts a fresh form once something was returned, or for another sale
    return <ReturnForm key={`${latestId}-${sale.id}`} action={createReturn} sale={sale} locations={locations} methods={methods} shift={shift ? { id: shift.id, locationId: shift.locationId } : null} returnKey={randomUUID()}/>
}

export default function NewReturn({ searchParams }: PageProps<'/return/new'>){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewReturnContent searchParams={searchParams}/>
        </Suspense>
    )
}
