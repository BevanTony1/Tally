'use client'
import ListError from './ListError'
import { StockListSkeleton } from './Skeletons'
import StockList from './StockList'
import type { StockListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function StockScreen(){
    const { data, hasFailed, isLoading, reload } = useList<StockListData>(listKeys.stock)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <StockListSkeleton/>
    return <StockList userId={data.userId} entries={data.entries} hasOlder={data.hasOlder} showLocation={data.showLocation}/>
}
