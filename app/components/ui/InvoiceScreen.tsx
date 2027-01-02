'use client'
import { Suspense } from 'react'
import InvoiceList from './InvoiceList'
import ListError from './ListError'
import { ListSkeleton } from './Skeletons'
import type { InvoiceListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

const skeleton = <ListSkeleton label='Loading invoices' columns={['Invoice', 'Customer', 'Invoice date', 'Due date', 'Total', 'Left to pay', 'Status', 'Added by']}/>

export default function InvoiceScreen(){
    const { data, hasFailed, isLoading, reload } = useList<InvoiceListData>(listKeys.invoices)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return skeleton
    return <Suspense fallback={skeleton}><InvoiceList {...data}/></Suspense>
}
