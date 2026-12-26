'use client'
import Link from 'next/link'
import { RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableEmptyRow from './TableEmptyRow'
import TableSearch from './TableSearch'
import type { DocumentData, Field, FieldValue } from '@/app/lib/field-types'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

function formatValue(field: Field, value: FieldValue | undefined){
    if(field.type === 'checkbox') return value ? 'Yes' : 'No'
    return value === null || value === undefined ? '' : String(value)
}

type DocumentItem = { id: number, data: DocumentData }

type DocumentListProps = {
    page: { name: string, route: string }
    fields: Field[]
    documents: DocumentItem[]
    // Which part of the list this is, starting at 1 with the newest
    pageNumber: number
    hasOlder: boolean
}

export default function DocumentList({ page, fields, documents, pageNumber, hasOlder }: DocumentListProps){
    const searchColumns: SearchColumn<DocumentItem>[] = [
        { key: 'id', label: 'ID', getText: (document) => [`#${document.id}`, String(document.id)] },
        ...fields.map((field) => ({
            key: String(field.id),
            label: field.label,
            getText: (document: DocumentItem) => formatValue(field, document.data[field.id])
        }))
    ]
    const { results, search } = useTableSearch(documents, searchColumns)
    const hasMorePages = pageNumber > 1 || hasOlder

    return(
        <div className='grid gap-3'>
            {/* Only the entries of this page are loaded, so only those are searched */}
            <TableSearch search={search} label={hasMorePages ? 'Search this page' : 'Search entries'}/>
            <div className='rounded-lg border'>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className='w-16'>ID</TableHead>
                            {fields.map((field) => <TableHead key={field.id}>{field.label}</TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((document) => (
                            <TableRow key={document.id}>
                                <TableCell className='font-medium'>
                                    <Link href={`${page.route}/${document.id}`} className='underline-offset-4 hover:underline'>#{document.id}</Link>
                                </TableCell>
                                {fields.map((field, index) => {
                                    const text = formatValue(field, document.data[field.id])
                                    return(
                                        <TableCell key={field.id} className='max-w-64 truncate'>
                                            {index === 0 ? <Link href={`${page.route}/${document.id}`} className='font-medium hover:underline'>{text}</Link> : text}
                                        </TableCell>
                                    )
                                })}
                            </TableRow>
                        ))}
                        {results.length === 0 && (
                            <TableEmptyRow colSpan={fields.length + 1}>
                                {documents.length > 0
                                    ? (hasMorePages ? 'No entries on this page match your search.' : 'No entries match your search.')
                                    : pageNumber > 1
                                        ? <>There are no entries this far back. <Link href={page.route} className='underline'>Show the newest</Link>.</>
                                        : 'No entries yet.'}
                            </TableEmptyRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            {hasMorePages && (
                <nav aria-label='Entries' className='flex items-center justify-end gap-2'>
                    <span className='mr-2 text-sm text-muted-foreground'>Page {pageNumber}</span>
                    {pageNumber > 1 && <Button size='sm' variant='outline' nativeButton={false} render={<Link href={pageNumber === 2 ? page.route : `${page.route}?page=${pageNumber - 1}`}/>}><RiArrowLeftSLine/> Newer</Button>}
                    {hasOlder && <Button size='sm' variant='outline' nativeButton={false} render={<Link href={`${page.route}?page=${pageNumber + 1}`}/>}>Older <RiArrowRightSLine/></Button>}
                </nav>
            )}
        </div>
    )
}
