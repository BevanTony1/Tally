'use client'
import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { RiQuestionLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import HelpTopic, { getTopicTitle } from './HelpTopic'
import ListError from './ListError'
import type { HelpData } from '@/app/lib/list-data'
import { findTopic, knowledgeBaseRoute, startTopic, topicHref } from '@/app/lib/help-topics'
import { listKeys, useList } from '@/hooks/use-list'

// Only on screen while the panel is open, so the texts are loaded then
function HelpPanel({ path }: { path: string }){
    const { data, hasFailed, isLoading, reload } = useList<HelpData>(listKeys.help)
    // Another topic that was opened from the first one
    const [openedTopic, setOpenedTopic] = useState<string | null>(null)
    const topic = openedTopic ?? (data ? findTopic(path, data.sections.flatMap((section) => section.pages.map((page) => page.route))) : startTopic)

    return(
        <>
            <SheetHeader className='pr-14'>
                <SheetTitle>{data ? getTopicTitle(data, topic) : 'Help'}</SheetTitle>
            </SheetHeader>
            {/* The key starts another topic at the top */}
            <div key={topic} className='min-h-0 flex-1 overflow-y-auto px-6 pb-2'>
                {data
                    ? <HelpTopic data={data} topic={topic} onOpenTopic={setOpenedTopic}/>
                    : hasFailed ? <ListError isLoading={isLoading} onRetry={reload}/> : <div role='status' aria-label='Loading help' className='grid gap-3'><Skeleton className='h-4 w-full'/><Skeleton className='h-4 w-2/3'/><Skeleton className='h-24 w-full'/></div>}
            </div>
            <SheetFooter>
                {/* In a new tab, so a form that isn't saved yet stays */}
                <Button variant='outline' nativeButton={false} render={<a href={topicHref(topic)} target='_blank' rel='noreferrer'/>}>Open in the Knowledge base</Button>
            </SheetFooter>
        </>
    )
}

// Explains the page the user is on, next to it
export default function HelpButton(){
    const path = usePathname()
    if(path === knowledgeBaseRoute) return null
    return(
        <Sheet>
            <SheetTrigger render={<Button size='icon-sm' variant='outline' aria-label='Help with this page' className='text-muted-foreground'/>}><RiQuestionLine/></SheetTrigger>
            <SheetContent className='data-[side=right]:w-full data-[side=right]:sm:max-w-md'>
                <HelpPanel path={path}/>
            </SheetContent>
        </Sheet>
    )
}
