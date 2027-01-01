'use client'
import ListError from './ListError'
import PageList from './PageList'
import { PageListSkeleton } from './Skeletons'
import type { PageListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function PagesScreen(){
    const { data, hasFailed, isLoading, reload } = useList<PageListData>(listKeys.pages)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <PageListSkeleton/>
    return <PageList userId={data.userId} pages={data.pages} sections={data.sections}/>
}
