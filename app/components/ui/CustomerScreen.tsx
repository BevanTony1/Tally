'use client'
import ListError from './ListError'
import CustomerList from './CustomerList'
import { ListSkeleton } from './Skeletons'
import type { CustomerListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function CustomerScreen(){
    const { data, hasFailed, isLoading, reload } = useList<CustomerListData>(listKeys.customers)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading customers' columns={['Name', 'Phone', 'Email']}/>
    return <CustomerList customers={data.customers} canEdit={data.canEdit}/>
}
