import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { HelpData } from '@/app/lib/list-data'
import { flowsTopic, startTopic } from '@/app/lib/help-topics'

type HelpPage = HelpData['sections'][number]['pages'][number]

export const findHelpPage = (data: HelpData, topic: string): HelpPage | undefined => data.sections.flatMap((section) => section.pages).find((page) => page.route === topic)

// Undefined when there is no such topic, or it is about a page the user can't open
export function getTopicTitle(data: HelpData, topic: string){
    if(topic === startTopic) return 'Getting started'
    if(topic === flowsTopic && data.flows.length > 0) return 'How it fits together'
    return findHelpPage(data, topic)?.name
}

function Part({ title, children }: { title: string, children: ReactNode }){
    return(
        <section className='grid gap-3'>
            <h2 className='font-heading font-medium'>{title}</h2>
            {children}
        </section>
    )
}

type HelpTopicProps = {
    data: HelpData
    topic: string
    // The screen changes the address, the panel next to a page stays where it is
    onOpenTopic: (topic: string) => void
}

// What the knowledge base says about a topic, below its title
export default function HelpTopic({ data, topic, onOpenTopic }: HelpTopicProps){
    if(topic === flowsTopic){
        return(
            <div className='grid gap-8'>
                {data.flows.map((flow) => (
                    <Part key={flow.title} title={flow.title}>
                        <ol className='grid list-decimal gap-2 pl-5 text-sm marker:text-muted-foreground'>
                            {flow.steps.map((step) => (
                                <li key={step.route}>
                                    <Button variant='link' className='h-auto p-0 text-foreground underline' onClick={() => onOpenTopic(step.route)}>{step.name}</Button>
                                    <p>{step.text}</p>
                                </li>
                            ))}
                        </ol>
                    </Part>
                ))}
            </div>
        )
    }

    const page = findHelpPage(data, topic)
    const article = topic === startTopic ? data.start : page?.article
    if(!article){
        return page?.description
            ? <p className='text-sm wrap-break-word whitespace-pre-line'>{page.description}</p>
            : <p className='text-sm text-muted-foreground'>No explanation yet. Whoever manages the pages can add one in the settings of this page.</p>
    }
    return(
        <div className='grid gap-8'>
            <div className='grid gap-2 text-sm'>
                <p className='text-base'>{article.summary}</p>
                <p className='text-muted-foreground'>Used by: {article.usedBy}</p>
            </div>
            {article.tasks.length > 0 && (
                <Part title='How to'>
                    <div className='grid gap-5'>
                        {article.tasks.map((task) => (
                            <div key={task.title} className='grid gap-2 text-sm'>
                                <h3 className='font-medium'>{task.title}</h3>
                                {task.steps.length === 1
                                    ? <p>{task.steps[0]}</p>
                                    : <ol className='grid list-decimal gap-1 pl-5 marker:text-muted-foreground'>{task.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
                            </div>
                        ))}
                    </div>
                </Part>
            )}
            {article.notes.length > 0 && (
                <Part title='Good to know'>
                    <ul className='grid list-disc gap-1 pl-5 text-sm marker:text-muted-foreground'>{article.notes.map((note) => <li key={note}>{note}</li>)}</ul>
                </Part>
            )}
            {article.related.length > 0 && (
                <Part title='Works with'>
                    <div className='flex flex-wrap gap-2'>
                        {article.related.map(({ route, name }) => <Button key={route} size='sm' variant='outline' onClick={() => onOpenTopic(route)}>{name}</Button>)}
                    </div>
                </Part>
            )}
        </div>
    )
}
