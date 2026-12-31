export const maxDashboardColumns = 4
export const defaultDashboardColumns = 2
export const maxSectionHeight = 4
export const defaultSectionHeight = 2

export type SectionColumn = {
    key: string
    label: string
    // How to sort it, by default as text
    isNumber?: boolean
    // A number that is shown with the currency
    isAmount?: boolean
    // The values from first to last, for example Low, Medium and High
    order?: string[]
    // A date that is red once it has passed
    isDeadline?: boolean
}

// A number about all rows, also the ones that aren't here
export type SectionTotal = { label: string, value: string, isAmount?: boolean }

// What a section shows of its page. The first cell of a row links to the row's own screen.
export type SectionData = {
    // Above the table. The lowest sections only show these.
    totals?: SectionTotal[]
    // Empty when the page has no fields
    columns: SectionColumn[]
    // Rows that need no more work are crossed out. This is their status, like Done.
    rows: { id: number, cells: string[], closedAs?: string }[]
    // Whether the page has more entries than these
    hasMore: boolean
    emptyMessage: string
    // Where the screens of the rows are, when that isn't below the page itself. Null when the user can't open them.
    rowRoute?: string | null
}

// The dashboard has as many columns as chosen, as long as they fit. The classes go by the space there is, so they need a
// parent with @container. They are written out in full, because Tailwind only finds whole class names.
const gridClasses = [
    'grid-cols-1',
    'grid-cols-1 @xl:grid-cols-2',
    'grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3',
    'grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4'
]

// A section is never wider than the columns that are shown
const widthClasses = [
    'col-span-1',
    'col-span-1 @xl:col-span-2',
    'col-span-1 @xl:col-span-2 @3xl:col-span-3',
    'col-span-1 @xl:col-span-2 @3xl:col-span-3 @5xl:col-span-4'
]

const heightClasses = ['row-span-1', 'row-span-2', 'row-span-3', 'row-span-4']

export const gridClass = (columns: number) => `grid gap-4 auto-rows-[10rem] ${gridClasses[columns - 1]}`
export const sectionClass = (width: number, height: number, columns: number) => `${widthClasses[Math.min(width, columns) - 1]} ${heightClasses[height - 1]}`
