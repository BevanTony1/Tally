'use client'
import Link from 'next/link'
import { RiPencilLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { roleKeys, type RoleKey } from '@/app/lib/roles'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type Role = { id: number, name: string, key: RoleKey | null, pageCount: number, userCount: number }

const pagesText = (role: Role) => role.key === roleKeys.superAdmin ? 'Every page' : String(role.pageCount)

const searchColumns: SearchColumn<Role>[] = [
    { key: 'name', label: 'Name', getText: (role) => role.name },
    { key: 'pages', label: 'Pages', getText: pagesText },
    { key: 'users', label: 'Users', getText: (role) => String(role.userCount) }
]

export default function RoleList({ roles }: { roles: Role[] }){
    const { results, search } = useTableSearch(roles, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search roles'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead className='w-32'>Pages</TableHead>
                            <TableHead className='w-24'>Users</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Edit</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((role, index) => {
                            // Super admins can always do everything, so there is nothing to open
                            const canEdit = role.key !== roleKeys.superAdmin
                            return(
                                <TableRow key={role.id}>
                                    <TableIndexCell index={index}/>
                                    <TableCell className='min-w-40 font-medium whitespace-normal wrap-anywhere'>
                                        {canEdit ? <Link href={`/role/${role.id}`} className='hover:underline'>{role.name}</Link> : role.name}
                                    </TableCell>
                                    <TableCell>{pagesText(role)}</TableCell>
                                    <TableCell>{role.userCount}</TableCell>
                                    <TableCell>
                                        {canEdit && (
                                            <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={`/role/${role.id}`}/>} aria-label={`Edit ${role.name}`}>
                                                <RiPencilLine/>
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                        {results.length === 0 && <TableEmptyRow colSpan={5}>No roles match your search.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
