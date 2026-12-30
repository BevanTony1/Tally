'use client'
import ListError from './ListError'
import LocationList from './LocationList'
import { ListSkeleton } from './Skeletons'
import type { LocationListData } from '@/app/lib/list-data'
import { listKeys, useList } from '@/hooks/use-list'

export default function LocationScreen(){
    const { data, hasFailed, isLoading, reload } = useList<LocationListData>(listKeys.locations)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <ListSkeleton label='Loading locations' columns={['Name', 'Address']}/>
    return <LocationList locations={data.locations} canEdit={data.canEdit}/>
}
