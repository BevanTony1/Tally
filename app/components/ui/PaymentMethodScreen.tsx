'use client'
import ListError from './ListError'
import PaymentMethodList from './PaymentMethodList'
import { ListSkeleton } from './Skeletons'
import type { PaymentMethodListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function PaymentMethodScreen(){
    const { data, hasFailed, isLoading, reload } = useList<PaymentMethodListData>(listKeys.paymentMethods)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading payment methods' columns={['Name', 'Sales and returns', 'Bills and expenses']}/>
    return <PaymentMethodList {...data}/>
}
