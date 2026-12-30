'use client'
import ListError from './ListError'
import SupplierList from './SupplierList'
import { ListSkeleton } from './Skeletons'
import type { SupplierListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function SupplierScreen(){
    const { data, hasFailed, isLoading, reload } = useList<SupplierListData>(listKeys.suppliers)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading suppliers' columns={['Name', 'Contact person', 'Phone', 'Email']}/>
    return <SupplierList suppliers={data.suppliers} canEdit={data.canEdit}/>
}
