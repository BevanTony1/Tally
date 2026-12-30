'use client'
import ListError from './ListError'
import TransferList from './TransferList'
import { ListSkeleton } from './Skeletons'
import type { TransferListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function TransferScreen(){
    const { data, hasFailed, isLoading, reload } = useList<TransferListData>(listKeys.transfers)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading transfers' columns={['Transfer', 'Date', 'From', 'To', 'Items', 'Note', 'Moved by']}/>
    return <TransferList transfers={data.transfers} hasOlder={data.hasOlder}/>
}
