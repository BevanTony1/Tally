'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { SupplierListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<SupplierListData['suppliers'][number]>[] = [
    { key: 'name', label: 'Name', getText: (supplier) => supplier.name },
    { key: 'contactPerson', label: 'Contact person', getText: (supplier) => supplier.contactPerson },
    { key: 'phone', label: 'Phone', getText: (supplier) => supplier.phone },
    { key: 'email', label: 'Email', getText: (supplier) => supplier.email }
]

export default function SupplierList({ suppliers, canEdit }: SupplierListData){
    const { results, search } = useTableSearch(suppliers, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search suppliers'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>Contact person</TableHead>
                            <TableHead>Phone</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((supplier, index) => (
                            <TableRow key={supplier.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                    <Link href={`/supplier/${supplier.id}`} className='hover:underline'>{supplier.name}</Link>
                                </TableCell>
                                <TableCell className='max-w-48 truncate'>{supplier.contactPerson}</TableCell>
                                <TableCell>{supplier.phone}</TableCell>
                                <TableCell className='max-w-64 truncate text-muted-foreground'>{supplier.email}</TableCell>
                                <TableCell>
                                    {canEdit && (
                                        <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`/supplier/${supplier.id}`}/>} aria-label={`Edit ${supplier.name}`}>
                                            <RiPencilLine/>
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={6}>{suppliers.length === 0 ? 'No suppliers yet.' : 'No suppliers match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
