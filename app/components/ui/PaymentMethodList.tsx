'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import type { PaymentMethodListData } from '@/app/lib/list-data'
import { paymentMethodRoute } from '@/app/lib/payment-options'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

const yesNo = (isOn: boolean) => isOn ? 'Yes' : 'No'

const searchColumns: SearchColumn<PaymentMethodListData['methods'][number]>[] = [
    { key: 'name', label: 'Name', getText: (method) => method.name },
    { key: 'forSales', label: 'Sales and returns', getText: (method) => yesNo(method.forSales) },
    { key: 'forPurchases', label: 'Bills and expenses', getText: (method) => yesNo(method.forPurchases) }
]

export default function PaymentMethodList({ methods, canEdit }: PaymentMethodListData){
    const { results, search } = useTableSearch(methods, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search payment methods'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>Sales and returns</TableHead>
                            <TableHead>Bills and expenses</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((method, index) => (
                            <TableRow key={method.id}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                    <Link href={`${paymentMethodRoute}/${method.id}`} className='hover:underline'>{method.name}</Link>
                                </TableCell>
                                <TableCell className='text-muted-foreground'>{yesNo(method.forSales)}</TableCell>
                                <TableCell className='text-muted-foreground'>{yesNo(method.forPurchases)}</TableCell>
                                <TableCell>
                                    {canEdit && !method.isCash && (
                                        <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`${paymentMethodRoute}/${method.id}`}/>} aria-label={`Edit ${method.name}`}>
                                            <RiPencilLine/>
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {results.length === 0 && <TableEmptyRow colSpan={5}>No payment methods match your search.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
