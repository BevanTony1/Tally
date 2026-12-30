'use client'
import ListError from './ListError'
import LowStockList from './LowStockList'
import { ListSkeleton } from './Skeletons'
import type { LowStockListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function LowStockScreen(){
    const { data, hasFailed, isLoading, reload } = useList<LowStockListData>(listKeys.lowStock)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading low stock' columns={['Item', 'SKU', 'Category', 'Unit', 'On hand', 'Minimum', 'Short', 'On order']}/>
    return <LowStockList items={data.items} canOpenItems={data.canOpenItems}/>
}
