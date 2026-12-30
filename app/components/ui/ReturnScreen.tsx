'use client'
import { Suspense } from 'react'
import ListError from './ListError'
import ReturnList from './ReturnList'
import { ListSkeleton } from './Skeletons'
import type { ReturnListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading returns' columns={['Return', 'Date', 'Sale', 'Customer', 'Items', 'Refunded by', 'Refund', 'Added by']}/>

export default function ReturnScreen(){
    const { data, hasFailed, isLoading, reload } = useList<ReturnListData>(listKeys.returns)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><ReturnList returns={data.returns} hasOlder={data.hasOlder} showLocation={data.showLocation}/></Suspense>
}
