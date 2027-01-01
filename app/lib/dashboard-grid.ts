import type { CSSProperties } from 'react'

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

export const gridClass = (columns: number) => `grid gap-4 auto-rows-[10rem] ${gridClasses[columns - 1]}`

// Where a section is: its first column, counted from 1, and how many columns and rows it takes up
export type SectionPlace = { column: number, width: number, height: number }

// An empty place in a column. A section dropped there goes before the one with this index, or at the end.
export type FreeSpot = { column: number, row: number, height: number, before: number }

// Every column is filled from the top, so each can have another number of sections. A wide section goes below everything
// in the columns it covers. One that doesn't fit, because fewer columns are shown, goes where there is space first.
export function placeSections(sections: SectionPlace[], columns: number){
    const bottoms: number[] = Array(columns).fill(0)
    const spots: FreeSpot[] = []
    const getBottom = (column: number, width: number) => Math.max(...bottoms.slice(column - 1, column - 1 + width))

    const places = sections.map((section, index) => {
        const width = Math.min(section.width, columns)
        const starts = Array.from({ length: columns - width + 1 }, (_, start) => start + 1)
        const column = starts.includes(section.column)
            ? section.column
            : starts.reduce((best, start) => getBottom(start, width) < getBottom(best, width) ? start : best)
        const bottom = getBottom(column, width)
        for(let covered = column; covered < column + width; covered++){
            const end = bottoms[covered - 1]
            if(end < bottom) spots.push({ column: covered, row: end + 1, height: bottom - end, before: index })
            bottoms[covered - 1] = bottom + section.height
        }
        return { column, row: bottom + 1, width, height: section.height }
    })

    // One row more than the highest column, so there is always a place at the end
    const lastRow = Math.max(...bottoms) + 1
    const ends = bottoms.map((end, index) => ({ column: index + 1, row: end + 1, height: lastRow - end, before: sections.length }))
    return { places, spots: [...spots, ...ends], shortestColumn: bottoms.indexOf(Math.min(...bottoms)) + 1 }
}

// From left to right and top to bottom, which is also the order on a phone. It doesn't move anything: a
// section whose column isn't there anymore gets the one it is shown in, because that depends on the order.
export function inReadingOrder<T extends SectionPlace>(sections: T[], columns: number): T[] {
    const { places } = placeSections(sections, columns)
    return sections.map((section, index) => ({ section, place: places[index] }))
        .sort((a, b) => a.place.row - b.place.row || a.place.column - b.place.column)
        .map(({ section, place }) => ({ ...section, column: place.column }))
}

// Moves a section to the left when it would stick out at the right
export const fitColumn = <T extends SectionPlace>(section: T, columns: number): T => ({
    ...section, column: Math.min(section.column, columns - Math.min(section.width, columns) + 1)
})

// Sections from before columns could be chosen get the one they were shown in, which was the next free place in the grid
export function withColumns<T extends { column: number | null, width: number, height: number }>(sections: T[], columns: number): (T & { column: number })[] {
    const taken = new Set<string>()
    let row = 1
    let column = 1
    return sections.map((section) => {
        if(section.column !== null) return { ...section, column: section.column }
        const width = Math.min(section.width, columns)
        const cells = () => Array.from({ length: width * section.height }, (_, index) => `${row + Math.floor(index / width)} ${column + index % width}`)
        while(column + width - 1 > columns || cells().some((cell) => taken.has(cell))){
            column++
            if(column > columns){
                column = 1
                row++
            }
        }
        cells().forEach((cell) => taken.add(cell))
        return { ...section, column }
    })
}

// The place differs by how many columns fit, so there is one for each. These go with gridClasses.
const areaClasses = [
    '[grid-area:var(--area-1)]',
    '@xl:[grid-area:var(--area-2)]',
    '@3xl:[grid-area:var(--area-3)]',
    '@5xl:[grid-area:var(--area-4)]'
]

const toArea = ({ column, row, width, height }: SectionPlace & { row: number }) => `${row} / ${column} / span ${height} / span ${width}`

// What puts each section in its place, in the same order
export function getSectionAreas(sections: SectionPlace[], columns: number){
    const className = areaClasses.slice(0, columns).join(' ')
    const layouts = Array.from({ length: columns }, (_, index) => placeSections(sections, index + 1).places)
    return sections.map((_, index) => ({
        className,
        style: Object.fromEntries(layouts.map((places, shown) => [`--area-${shown + 1}`, toArea(places[index])])) as CSSProperties
    }))
}

// While editing, all columns are always there, or the place where a section lands couldn't be shown. They get a scrollbar
// when they don't fit.
export const getEditGrid = (columns: number) => ({
    className: 'grid gap-4 auto-rows-[10rem]',
    // At least 13rem for each column, with the gaps. The grid itself gets that width, because resizing goes by it.
    style: { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, minWidth: columns === 1 ? undefined : `${columns * 14 - 1}rem` }
})
export const getEditArea = (place: SectionPlace & { row: number }) => ({ gridArea: toArea(place) })
