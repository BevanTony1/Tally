export const countRoute = '/count'

// What the form sends for what to count. A category has its name behind the prefix, because it could be called "all" too.
export const allItems = 'all'
const categoryPrefix = 'category:'

export const toScope = (category: string | null) => category === null ? allItems : `${categoryPrefix}${category}`

// The category, or null for all items. Undefined when it is neither.
export function parseScope(scope: string){
    if(scope === allItems) return null
    return scope.startsWith(categoryPrefix) ? scope.slice(categoryPrefix.length) : undefined
}

export const scopeLabel = (category: string | null) => category === null ? 'All items' : category === '' ? 'Without a category' : category

export const isDifferent = (difference: string | null): difference is string => difference !== null && Number(difference) !== 0

// How the counted quantity differs from what was expected, by a quantity like -2
export function describeCount(difference: string){
    if(!isDifferent(difference)) return { text: 'Exact', variant: 'secondary' } as const
    return difference.startsWith('-') ? { text: `${difference.slice(1)} missing`, variant: 'destructive' } as const : { text: `${difference} extra`, variant: 'orange' } as const
}

type Counted = { counted: string | null, difference: string | null }

export const summarizeLines = (lines: Counted[]) => ({
    counted: lines.filter((line) => line.counted !== null).length,
    differences: lines.filter((line) => isDifferent(line.difference)).length
})

export const countFilters = {
    all: { label: 'All' },
    open: { label: 'Not counted' },
    different: { label: 'Differences' }
}

export type CountFilterName = keyof typeof countFilters

export const countFilterNames = Object.keys(countFilters) as CountFilterName[]

export const matchesCountFilter = (line: Counted, filter: CountFilterName) => filter === 'all' || (filter === 'open' ? line.counted === null : isDifferent(line.difference))

// How many items a count shows at once, and how many more each time
export const countStep = 100
