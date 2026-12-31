'use client'
import Link from 'next/link'
import { useCallback, useMemo, useState } from 'react'
import { RiArrowDownLine, RiArrowLeftSLine, RiArrowRightSLine, RiArrowUpLine, RiLayoutColumnLine, RiSearchLine } from '@remixicon/react'
import {
    columnFilteringFeature,
    columnVisibilityFeature,
    createColumnHelper,
    createFilteredRowModel,
    createPaginatedRowModel,
    createSortedRowModel,
    globalFilteringFeature,
    rowPaginationFeature,
    rowSortingFeature,
    tableFeatures,
    useTable,
    type ColumnVisibilityState,
    type PaginationState,
    type SortingState
} from '@tanstack/react-table'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toSearchText } from '@/hooks/use-table-search'
import { useAmounts } from './CurrencyProvider'
import TableEmptyRow from './TableEmptyRow'
import type { SectionColumn, SectionData } from '@/app/lib/dashboard-grid'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

// The table of a dashboard section: a shadcn data table (https://ui.shadcn.com/docs/components/base/data-table)

const features = tableFeatures({
    columnFilteringFeature,
    columnVisibilityFeature,
    globalFilteringFeature,
    rowPaginationFeature,
    rowSortingFeature,
    filteredRowModel: createFilteredRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    sortedRowModel: createSortedRowModel(),
    filterFns: {},
    sortFns: {}
})

type SectionRow = SectionData['rows'][number]

const columnHelper = createColumnHelper<typeof features, SectionRow>()

const pageSize = 10

const noHiddenColumns: ColumnVisibilityState = {}

function compareCells(column: SectionColumn, first: string, second: string){
    if(column.order) return column.order.indexOf(first) - column.order.indexOf(second)
    if(column.isNumber) return Number(first) - Number(second)
    // So #2 comes before #10
    return first.localeCompare(second, undefined, { numeric: true })
}

type SectionTableProps = {
    data: SectionData
    route: string
    title: string
    // The lowest sections have no room for the search and the page buttons, so there every row is in the list that scrolls
    isCompact: boolean
}

export default function SectionTable({ data, route, title, isCompact }: SectionTableProps){
    const showAmount = useAmounts()
    const today = useToday()
    const [sorting, setSorting] = useState<SortingState>([])
    const [search, setSearch] = useState('')
    const [chosenVisibility, setChosenVisibility] = useState<ColumnVisibilityState>(noHiddenColumns)
    const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize })

    // A section can become compact while it is open. Then nothing stays hidden, because the controls to undo that are gone.
    const columnVisibility = isCompact ? noHiddenColumns : chosenVisibility
    // The table only searches again when this changes, so it also has the columns to search in
    const globalFilter = useMemo(() => search && !isCompact ? { text: toSearchText(search), columnVisibility } : undefined, [search, isCompact, columnVisibility])

    const showCell = useCallback((column: SectionColumn, cell: string) => column.isAmount && cell ? showAmount(cell) : cell, [showAmount])
    const rowRoute = data.rowRoute === undefined ? route : data.rowRoute
    const columns = useMemo(() => columnHelper.columns(data.columns.map((column, index) => columnHelper.accessor(
        // Rows without a value go last either way
        (row) => row.cells[index] || undefined,
        {
            id: column.key,
            header: column.label,
            // The first column has the link to the row
            enableHiding: index > 0,
            sortUndefined: 'last',
            sortFn: (first, second) => compareCells(column, first.original.cells[index], second.original.cells[index]),
            sortDescFirst: false,
            cell: ({ row: { original: row } }) => index === 0 && rowRoute !== null
                // Without a value there would be nothing to click
                ? <Link href={`${rowRoute}/${row.id}`} className='font-medium hover:underline'>{row.cells[0] || `#${row.id}`}{row.closedAs && <span className='sr-only'> ({row.closedAs})</span>}</Link>
                : column.isDeadline && today !== null && row.cells[index] && row.cells[index] < today
                    ? <span className='text-destructive'>{row.cells[index]}<span className='sr-only'> (late)</span></span>
                    : showCell(column, row.cells[index])
        }
    ))), [data.columns, rowRoute, showCell, today])

    const table = useTable({
        features,
        data: data.rows,
        columns,
        getRowId: (row) => String(row.id),
        globalFilterFn: (row, columnId, filter: { text: string }) => {
            const cell = String(row.getValue(columnId) ?? '')
            const column = data.columns.find((column) => column.key === columnId)
            return [cell, ...(column ? [showCell(column, cell)] : [])].some((text) => toSearchText(text).includes(filter.text))
        },
        // By default this goes by the first row, which may have no value
        getColumnCanGlobalFilter: (column) => columnVisibility[column.id] !== false,
        onSortingChange: setSorting,
        onColumnVisibilityChange: setChosenVisibility,
        onPaginationChange: setPagination,
        state: { sorting, globalFilter, columnVisibility, pagination: isCompact ? { pageIndex: 0, pageSize: Math.max(data.rows.length, 1) } : pagination }
    })

    const { rows } = table.getRowModel()
    const visibleCount = table.getVisibleLeafColumns().length
    // Two columns fit in the narrowest section, more of them scroll sideways
    const isFixed = visibleCount <= 2
    const matchCount = table.getFilteredRowModel().rows.length
    const firstRow = pagination.pageIndex * pagination.pageSize + 1
    const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide())

    return(
        <div className='flex h-full flex-col'>
            {!isCompact && (
                <div className='flex items-center gap-2 px-(--card-spacing) pb-2'>
                    <InputGroup className='h-8'>
                        <InputGroupAddon><RiSearchLine/></InputGroupAddon>
                        <InputGroupInput
                          type='search'
                          placeholder='Search...'
                          aria-label={`Search ${title}`}
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          // The preview is inside the form that edits the dashboard, which Enter would save
                          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
                        />
                    </InputGroup>
                    {hideableColumns.length > 0 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger render={<Button size='icon-sm' variant='outline' aria-label={`Columns of ${title}`} title='Columns'/>}><RiLayoutColumnLine/></DropdownMenuTrigger>
                            <DropdownMenuContent align='end' className='w-48'>
                                <DropdownMenuGroup>
                                    {hideableColumns.map((column) => (
                                        <DropdownMenuCheckboxItem key={column.id} checked={column.getIsVisible()} onCheckedChange={(isVisible) => column.toggleVisibility(isVisible)}>
                                            <span className='truncate'>{String(column.columnDef.header)}</span>
                                        </DropdownMenuCheckboxItem>
                                    ))}
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            )}
            {/* The table scrolls by itself, so its header stays in view */}
            <div className='min-h-0 flex-1 *:data-[slot=table-container]:h-full *:data-[slot=table-container]:overflow-auto'>
                <Table className={cn(isFixed && 'table-fixed')}>
                    <TableHeader className='sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--border)]'>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id}>
                                {headerGroup.headers.map((header) => {
                                    const direction = header.column.getIsSorted()
                                    return(
                                        <TableHead key={header.id} className='first:pl-(--card-spacing) last:pr-(--card-spacing)' aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none'}>
                                            {/* Each click goes one step further: ascending, descending, and back to the page's own order */}
                                            <Button size='sm' variant='ghost' className={cn('-ml-3', isFixed && 'max-w-full')} onClick={header.column.getToggleSortingHandler()}>
                                                <span className='truncate'><table.FlexRender header={header}/></span>
                                                {direction && (direction === 'desc' ? <RiArrowDownLine/> : <RiArrowUpLine/>)}
                                            </Button>
                                        </TableHead>
                                    )
                                })}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {rows.map((row) => (
                            <TableRow key={row.id} className={cn(row.original.closedAs && 'text-muted-foreground line-through')}>
                                {row.getVisibleCells().map((cell) => (
                                    <TableCell key={cell.id} className='max-w-48 truncate first:pl-(--card-spacing) last:pr-(--card-spacing)'><table.FlexRender cell={cell}/></TableCell>
                                ))}
                            </TableRow>
                        ))}
                        {rows.length === 0 && <TableEmptyRow colSpan={visibleCount} className='h-16'>{data.rows.length === 0 ? data.emptyMessage : 'Nothing matches your search.'}</TableEmptyRow>}
                        {/* Searching and sorting only cover the rows that are here, so say where the others are */}
                        {data.hasMore && (
                            <TableRow>
                                <TableCell colSpan={visibleCount} className='text-center'>
                                    <Link href={route} className='text-muted-foreground hover:underline'>{`Only the first ${data.rows.length} are here. Show all`}</Link>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            {!isCompact && matchCount > pagination.pageSize && (
                <div className='flex items-center justify-between gap-2 border-t px-(--card-spacing) py-1.5 text-sm text-muted-foreground'>
                    <span aria-live='polite'>{`${firstRow}–${firstRow + rows.length - 1} of ${matchCount}`}</span>
                    <div className='flex gap-1'>
                        <Button size='icon-sm' variant='ghost' aria-label={`Previous page of ${title}`} onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}><RiArrowLeftSLine/></Button>
                        <Button size='icon-sm' variant='ghost' aria-label={`Next page of ${title}`} onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}><RiArrowRightSLine/></Button>
                    </div>
                </div>
            )}
        </div>
    )
}
