'use client'
import { Suspense } from 'react'
import ItemList from './ItemList'
import ListError from './ListError'
import { ItemListSkeleton } from './Skeletons'
import type { ItemListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function ItemScreen(){
    const { data, hasFailed, isLoading, reload } = useList<ItemListData>(listKeys.items)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ItemListSkeleton/>
    return <Suspense fallback={<ItemListSkeleton/>}><ItemList items={data.items} canEdit={data.canEdit}/></Suspense>
}
