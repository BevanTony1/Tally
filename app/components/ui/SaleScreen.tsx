'use client'
import { Suspense } from 'react'
import ListError from './ListError'
import SaleList from './SaleList'
import { ListSkeleton } from './Skeletons'
import type { SaleListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading sales' columns={['Sale', 'Date', 'Customer', 'Items', 'Payment', 'Total', 'Cashier']}/>

export default function SaleScreen(){
    const { data, hasFailed, isLoading, reload } = useList<SaleListData>(listKeys.sales)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><SaleList sales={data.sales} hasOlder={data.hasOlder} showLocation={data.showLocation}/></Suspense>
}
