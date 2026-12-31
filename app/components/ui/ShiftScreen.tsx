'use client'
import { Suspense } from 'react'
import ListError from './ListError'
import ShiftList from './ShiftList'
import { ListSkeleton } from './Skeletons'
import type { ShiftListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading shifts' columns={['Shift', 'Cashier', 'Opened', 'Closed', 'Expected', 'Counted', 'Difference']}/>

export default function ShiftScreen(){
    const { data, hasFailed, isLoading, reload } = useList<ShiftListData>(listKeys.shifts)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><ShiftList shifts={data.shifts} hasOlder={data.hasOlder} showLocation={data.showLocation}/></Suspense>
}
