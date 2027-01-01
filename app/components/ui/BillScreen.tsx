'use client'
import { Suspense } from 'react'
import BillList from './BillList'
import ListError from './ListError'
import { ListSkeleton } from './Skeletons'
import type { BillListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading bills' columns={['Bill', 'Supplier', 'Bill number', 'Bill date', 'Due date', 'Amount', 'Left to pay', 'Status', 'Added by']}/>

export default function BillScreen(){
    const { data, hasFailed, isLoading, reload } = useList<BillListData>(listKeys.bills)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><BillList {...data}/></Suspense>
}
