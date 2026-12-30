'use client'
import ListError from './ListError'
import PurchaseList from './PurchaseList'
import { ListSkeleton } from './Skeletons'
import type { PurchaseListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function PurchaseScreen(){
    const { data, hasFailed, isLoading, reload } = useList<PurchaseListData>(listKeys.purchases)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading purchase orders' columns={['Order', 'Supplier', 'Order date', 'Expected', 'Status', 'Total', 'Added by']}/>
    return <PurchaseList orders={data.orders} hasOlder={data.hasOlder}/>
}
