import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { DocumentData, Field, FieldValue } from '@/app/lib/field-types'

function formatValue(field: Field, value: FieldValue | undefined){
    if(field.type === 'checkbox') return value ? 'Yes' : 'No'
    return value === null || value === undefined ? '' : String(value)
}

type DocumentListProps = {
    page: { name: string, route: string }
    fields: Field[]
    documents: { id: number, data: DocumentData }[]
    // Which part of the list this is, starting at 1 with the newest
    pageNumber: number
    hasOlder: boolean
}

export default function DocumentList({ page, fields, documents, pageNumber, hasOlder }: DocumentListProps){
    if(documents.length === 0 && pageNumber > 1){
        return <p>There are no entries this far back. <Link href={page.route} className='underline'>Show the newest</Link>.</p>
    }
    if(documents.length === 0){
        return <p>Nothing here yet. <Link href={`${page.route}/new`} className='underline'>Create the first one</Link>.</p>
    }

    return(
        <div className='grid gap-3'>
            <div className='rounded-lg border'>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className='w-16'>ID</TableHead>
                            {fields.map((field) => <TableHead key={field.id}>{field.label}</TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {documents.map((document) => (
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
                    </TableBody>
                </Table>
            </div>
            {(pageNumber > 1 || hasOlder) && (
                <nav aria-label='Entries' className='flex items-center justify-end gap-2'>
                    <span className='mr-2 text-sm text-muted-foreground'>Page {pageNumber}</span>
                    {pageNumber > 1 && <Button size='sm' variant='outline' nativeButton={false} render={<Link href={pageNumber === 2 ? page.route : `${page.route}?page=${pageNumber - 1}`}/>}><ChevronLeft/> Newer</Button>}
                    {hasOlder && <Button size='sm' variant='outline' nativeButton={false} render={<Link href={`${page.route}?page=${pageNumber + 1}`}/>}>Older <ChevronRight/></Button>}
                </nav>
            )}
        </div>
    )
}
