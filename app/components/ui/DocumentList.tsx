import Link from 'next/link'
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
    // Set when there are more documents than the ones listed
    limit?: number
}

export default function DocumentList({ page, fields, documents, limit }: DocumentListProps){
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
            {limit && <p className='text-sm text-muted-foreground'>Showing the {limit} newest.</p>}
        </div>
    )
}
