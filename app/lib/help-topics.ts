export const knowledgeBaseRoute = '/knowledge-base'

// The topics that aren't about one page. The others go by the route of their page, which starts with a slash.
export const startTopic = 'start'
export const flowsTopic = 'flows'

// Always with the topic, because a phone shows the list without one
export const topicHref = (topic: string) => `${knowledgeBaseRoute}?${new URLSearchParams({ topic })}`

// The topic about the screen at a path, like /item for /item/new. The closest page wins, because one can be below another.
export function findTopic(path: string, routes: string[]){
    const matches = routes.filter((route) => path === route || path.startsWith(`${route}/`))
    return matches.sort((a, b) => b.length - a.length)[0] ?? startTopic
}
