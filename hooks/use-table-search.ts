import { useState } from 'react'

export const searchMatches = {
    contains: { label: 'Contains', test: (text: string, query: string) => text.includes(query) },
    startsWith: { label: 'Starts with', test: (text: string, query: string) => text.startsWith(query) },
    exact: { label: 'Is exactly', test: (text: string, query: string) => text === query }
}

export type SearchMatch = keyof typeof searchMatches

export const searchMatchNames = Object.keys(searchMatches) as SearchMatch[]

export const allColumns = 'all'

export type SearchColumn<T> = {
    key: string
    label: string
    // What the table shows in this column. A cell with several values matches if one of them does.
    getText: (row: T) => string | string[]
}

// Searches the rows of a table by the text in its columns. Pass search to <TableSearch/> and show the results.
export function useTableSearch<T>(rows: T[], columns: SearchColumn<T>[]){
    const [query, setQuery] = useState('')
    const [chosenColumn, setColumn] = useState(allColumns)
    const [match, setMatch] = useState<SearchMatch>('contains')

    // The chosen column can disappear, for example when a field is removed from a page
    const column = columns.some(({ key }) => key === chosenColumn) ? chosenColumn : allColumns
    const searchedColumns = column === allColumns ? columns : columns.filter(({ key }) => key === column)
    const text = query.trim().toLowerCase()
    const results = text === '' ? rows : rows.filter((row) => searchedColumns.some(({ getText }) => (
        [getText(row)].flat().some((value) => searchMatches[match].test(value.trim().toLowerCase(), text))
    )))

    return {
        results,
        search: {
            query,
            setQuery,
            column,
            setColumn,
            match,
            setMatch,
            columns: columns.map(({ key, label }) => ({ key, label }))
        }
    }
}

export type TableSearchState = ReturnType<typeof useTableSearch>['search']
