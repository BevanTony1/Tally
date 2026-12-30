'use client'
import ListError from './ListError'
import ReceiptList from './ReceiptList'
import { ListSkeleton } from './Skeletons'
import type { ReceiptListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function ReceiptScreen(){
    const { data, hasFailed, isLoading, reload } = useList<ReceiptListData>(listKeys.receipts)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading receipts' columns={['Receipt', 'Date', 'Purchase order', 'Supplier', 'Items', 'Delivery note', 'Received by']}/>
    return <ReceiptList receipts={data.receipts} hasOlder={data.hasOlder} showLocation={data.showLocation}/>
}
