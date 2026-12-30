'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { LocationListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<LocationListData['locations'][number]>[] = [
    { key: 'name', label: 'Name', getText: (location) => location.name },
    { key: 'address', label: 'Address', getText: (location) => location.address }
]

export default function LocationList({ locations, canEdit }: LocationListData){
    const { results, search } = useTableSearch(locations, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search locations'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>Address</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((location, index) => (
                            <TableRow key={location.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                    <Link href={`/location/${location.id}`} className='hover:underline'>{location.name}</Link>
                                </TableCell>
                                <TableCell className='max-w-96 truncate text-muted-foreground'>{location.address}</TableCell>
                                <TableCell>
                                    {canEdit && (
                                        <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`/location/${location.id}`}/>} aria-label={`Edit ${location.name}`}>
                                            <RiPencilLine/>
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={4}>{locations.length === 0 ? 'No locations yet.' : 'No locations match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
