'use client'
import { Suspense } from 'react'
import QuotationList from './QuotationList'
import ListError from './ListError'
import { ListSkeleton } from './Skeletons'
import type { QuotationListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading quotations' columns={['Quotation', 'Customer', 'Quotation date', 'Valid until', 'Total', 'Status', 'Added by']}/>

export default function QuotationScreen(){
    const { data, hasFailed, isLoading, reload } = useList<QuotationListData>(listKeys.quotations)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><QuotationList {...data}/></Suspense>
}
