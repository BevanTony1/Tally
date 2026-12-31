'use client'
import { Suspense } from 'react'
import CountList from './CountList'
import ListError from './ListError'
import { ListSkeleton } from './Skeletons'
import type { CountListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading stock counts' columns={['Count', 'Items', 'Started', 'Started by', 'Counted', 'Differences', 'Status']}/>

export default function CountScreen(){
    const { data, hasFailed, isLoading, reload } = useList<CountListData>(listKeys.counts)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><CountList counts={data.counts} hasOlder={data.hasOlder} showLocation={data.showLocation}/></Suspense>
}
