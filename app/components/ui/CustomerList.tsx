'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { CustomerListData } from '@/app/lib/list-data'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const searchColumns: SearchColumn<CustomerListData['customers'][number]>[] = [
    { key: 'name', label: 'Name', getText: (customer) => customer.name },
    { key: 'phone', label: 'Phone', getText: (customer) => customer.phone },
    { key: 'email', label: 'Email', getText: (customer) => customer.email }
]

export default function CustomerList({ customers, canEdit }: CustomerListData){
    const { results, search } = useTableSearch(customers, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search customers'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>Phone</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((customer, index) => (
                            <TableRow key={customer.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                    <Link href={`/customer/${customer.id}`} className='hover:underline'>{customer.name}</Link>
                                </TableCell>
                                <TableCell>{customer.phone}</TableCell>
                                <TableCell className='max-w-64 truncate text-muted-foreground'>{customer.email}</TableCell>
                                <TableCell>
                                    {canEdit && (
                                        <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`/customer/${customer.id}`}/>} aria-label={`Edit ${customer.name}`}>
                                            <RiPencilLine/>
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={5}>{customers.length === 0 ? 'No customers yet.' : 'No customers match your search.'}</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
