'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import DocumentList from './DocumentList'
import ListError from './ListError'
import { PageViewSkeleton } from './Skeletons'
import type { EntryListData } from '@/app/lib/list-data'
import { parsePageNumber } from '@/app/lib/page-routes'
import { listKeys, useList } from '@/hooks/use-list'

function useEntryList(){
    const path = usePathname()
    const pageNumber = parsePageNumber(useSearchParams().get('page'))
    return useList<EntryListData>(listKeys.entries(path, pageNumber))
}

// Shows the list at this route. Until it is there, or when the route has something else, it shows the children from the server.
export default function EntryScreen({ children }: { children: ReactNode }){
    const { data } = useEntryList()
    const path = usePathname()
    const router = useRouter()
    const listPath = useRef<string | null>(null)

    // The page was a list and isn't anymore, so the children from the server are outdated too
    useEffect(() => {
        if(data) listPath.current = path
        else if(data === null && listPath.current === path){
            listPath.current = null
            router.refresh()
        }
    }, [data, path, router])

    return data ? <DocumentList {...data}/> : children
}

// What the server renders for a list, because EntryScreen loads the entries
export function EntryListPlaceholder(){
    const { hasFailed, isLoading, reload } = useEntryList()
    return hasFailed ? <ListError isLoading={isLoading} onRetry={reload}/> : <PageViewSkeleton/>
}
