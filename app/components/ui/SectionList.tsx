'use client'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableEmptyRow from './TableEmptyRow'
import TableSearch from './TableSearch'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type SectionItem = { id: number, section: string, pages: { id: number, name: string, route: string, canOpen: boolean }[] }

const searchColumns: SearchColumn<SectionItem>[] = [
    { key: 'name', label: 'Name', getText: ({ section }) => section },
    { key: 'pages', label: 'Pages', getText: ({ pages }) => pages.map((page) => page.name) }
]

export default function SectionList({ sections }: { sections: SectionItem[] }){
    const { results, search } = useTableSearch(sections, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search sections'/>
            <div className='rounded-lg border'>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Pages</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map(({ id, section, pages }) => (
                            <TableRow key={id}>
                                <TableCell className='font-medium'>{section}</TableCell>
                                <TableCell className='whitespace-normal'>
                                    {pages.length === 0 && <span className='text-muted-foreground'>No pages</span>}
                                    <div className='flex flex-wrap gap-x-3 gap-y-1'>
                                        {pages.map((page) => page.canOpen
                                            ? <Link key={page.id} href={page.route} className='hover:underline'>{page.name}</Link>
                                            : <span key={page.id} className='text-muted-foreground'>{page.name}</span>)}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={2}>{sections.length === 0 ? 'No sections yet.' : 'No sections match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}
