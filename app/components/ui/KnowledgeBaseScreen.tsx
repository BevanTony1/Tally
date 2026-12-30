'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { RiArrowLeftLine, RiSearchLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import HelpTopic, { findHelpPage, getTopicTitle } from './HelpTopic'
import ListError from './ListError'
import { HelpSkeleton } from './Skeletons'
import type { HelpData } from '@/app/lib/list-data'
import { flowsTopic, knowledgeBaseRoute, startTopic, topicHref } from '@/app/lib/help-topics'
import { listKeys, useList } from '@/hooks/use-list'
import { cn } from '@/lib/utils'

type Topic = { topic: string, title: string, texts: string[] }

const getTexts = ({ summary, usedBy, tasks, notes }: HelpData['start']) => [summary, ...tasks.flatMap((task) => [task.title, ...task.steps]), ...notes, usedBy]

// Every topic with all of its text, grouped like the sidebar
function toGroups(data: HelpData): { key: string, name: string, topics: Topic[] }[] {
    const general = [
        { topic: startTopic, texts: getTexts(data.start) },
        { topic: flowsTopic, texts: data.flows.flatMap((flow) => [flow.title, ...flow.steps.map((step) => step.text)]) }
    ].flatMap(({ topic, texts }) => {
        const title = getTopicTitle(data, topic)
        return title ? [{ topic, title, texts }] : []
    })
    return [
        { key: 'general', name: 'General', topics: general },
        ...data.sections.map((section) => ({
            key: String(section.id),
            name: section.name,
            topics: section.pages.map((page) => ({ topic: page.route, title: page.name, texts: page.article ? getTexts(page.article) : [page.description] }))
        }))
    ]
}

// Keeps the topics that have every word somewhere, with the first text that has one of them when the title doesn't
function searchTopics(topics: Topic[], words: string[]){
    return topics.flatMap(({ topic, title, texts }) => {
        const has = (text: string, word: string) => text.toLowerCase().includes(word)
        if(!words.every((word) => [title, ...texts].some((text) => has(text, word)))) return []
        const missing = words.filter((word) => !has(title, word))
        return [{ topic, title, match: missing.length > 0 ? texts.find((text) => missing.some((word) => has(text, word))) : undefined }]
    })
}

export default function KnowledgeBaseScreen(){
    const router = useRouter()
    const chosenTopic = useSearchParams().get('topic')
    const [query, setQuery] = useState('')
    const { data, hasFailed, isLoading, reload } = useList<HelpData>(listKeys.help)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <HelpSkeleton/>

    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const groups = toGroups(data).map((group) => ({ ...group, topics: searchTopics(group.topics, words) })).filter((group) => group.topics.length > 0)
    const topic = chosenTopic ?? startTopic
    const title = getTopicTitle(data, topic)
    const canOpenPage = topic !== knowledgeBaseRoute && findHelpPage(data, topic) !== undefined

    // On a phone there is only room for the list or a topic. Without a topic in the address, that is the list.
    return(
        <div className='grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]'>
            <div className={cn('flex flex-col gap-4 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)]', chosenTopic !== null && 'max-lg:hidden')}>
                <InputGroup className='shrink-0'>
                    <InputGroupAddon><RiSearchLine/></InputGroupAddon>
                    <InputGroupInput type='search' placeholder='Search the Knowledge base...' aria-label='Search the Knowledge base' value={query} onChange={(event) => setQuery(event.target.value)}/>
                </InputGroup>
                <nav aria-label='Topics' className='grid gap-4 lg:min-h-0 lg:overflow-y-auto'>
                    {groups.map((group) => (
                        <div key={group.key} className='grid gap-1'>
                            <h2 className='px-3 text-xs font-medium text-muted-foreground'>{group.name}</h2>
                            {group.topics.map((found) => (
                                <Button
                                  key={found.topic}
                                  variant={found.topic === topic ? 'secondary' : 'ghost'}
                                  nativeButton={false}
                                  // On a phone the first topic has to be in the address too, or the list stays
                                  render={<Link href={found.topic === startTopic ? `${knowledgeBaseRoute}?topic=${startTopic}` : topicHref(found.topic)}/>}
                                  aria-current={found.topic === topic ? 'page' : undefined}
                                  className='h-auto min-h-9 justify-start px-3 py-2 text-left whitespace-normal'
                                >
                                    <span className='grid min-w-0 gap-0.5'>
                                        <span className='wrap-break-word'>{found.title}</span>
                                        {found.match && <span className='line-clamp-2 text-xs font-normal wrap-break-word text-muted-foreground'>{found.match}</span>}
                                    </span>
                                </Button>
                            ))}
                        </div>
                    ))}
                </nav>
                {groups.length === 0 && <p role='status' className='px-3 text-sm text-muted-foreground'>Nothing found. Try another word.</p>}
            </div>
            <div className={cn('grid min-w-0 gap-4', chosenTopic === null && 'max-lg:hidden')}>
                <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={knowledgeBaseRoute}/>} className='justify-self-start lg:hidden'><RiArrowLeftLine/> All topics</Button>
                <FormCard>
                    <FormHeader title={title ?? 'Not found'}>
                        {canOpenPage && <Button size='sm' variant='outline' nativeButton={false} render={<Link href={topic}/>}>Open page</Button>}
                    </FormHeader>
                    {title
                        ? <HelpTopic data={data} topic={topic} onOpenTopic={(topic) => router.push(topicHref(topic))}/>
                        : <p className='text-sm text-muted-foreground'>This topic doesn&apos;t exist, or your role can&apos;t open that page.</p>}
                </FormCard>
            </div>
        </div>
    )
}
