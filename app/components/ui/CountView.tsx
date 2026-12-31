'use client'
import CountDetails from './CountDetails'
import CountSheet from './CountSheet'
import ListError from './ListError'
import { ListSkeleton } from './Skeletons'
import type { CountSheetData } from '@/app/lib/list-data'
import type { PageAccess } from '@/app/lib/page-access'
import { listKeys, useList } from '@/hooks/use-list'

// One stock count: to fill in while it is open, and to read once it is finished
export default function CountView({ countId, access }: { countId: number, access: PageAccess }){
    const { data, hasFailed, isLoading, reload } = useList<CountSheetData>(listKeys.count(countId))
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading stock count' columns={['Item', 'Counted', 'Difference', 'Expected', 'Counted by']}/>
    return data.finishedAt === null ? <CountSheet count={data} access={access}/> : <CountDetails count={data} finishedAt={data.finishedAt}/>
}
