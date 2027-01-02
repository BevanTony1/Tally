'use client'
import { Suspense } from 'react'
import ExpenseList from './ExpenseList'
import ListError from './ListError'
import { ListSkeleton } from './Skeletons'
import type { ExpenseListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading expenses' columns={['Expense', 'Date', 'Category', 'Paid to', 'Amount', 'Method', 'Added by']}/>

export default function ExpenseScreen(){
    const { data, hasFailed, isLoading, reload } = useList<ExpenseListData>(listKeys.expenses)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><ExpenseList {...data}/></Suspense>
}
