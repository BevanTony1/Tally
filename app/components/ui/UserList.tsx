'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { updateUserRole } from '@/app/actions/users'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type User = { id: number, name: string, email: string, roleId: number | null }
type Role = { id: number, name: string }

const getSearchColumns = (roles: Role[]): SearchColumn<User>[] => [
    { key: 'name', label: 'Name', getText: (user) => user.name },
    { key: 'email', label: 'Email', getText: (user) => user.email },
    { key: 'role', label: 'Role', getText: (user) => roles.find((role) => role.id === user.roleId)?.name ?? 'No role' }
]

function UserRow({ user, index, roles, isSelf }: { user: User, index: number, roles: Role[], isSelf: boolean }){
    const items = roles.map((role) => ({ value: String(role.id), label: role.name }))
    const [roleId, setRoleId] = useOptimistic(user.roleId === null ? null : String(user.roleId))
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (newRoleId: string | null) => {
        if(!newRoleId) return
        startTransition(async () => {
            setRoleId(newRoleId)
            try {
                const result = await updateUserRole(user.id, Number(newRoleId))
                setError(result.success ? null : result.message)
            } catch (error) {
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
                setError('Could not change the role. Try again.')
            }
        })
    }

    return(
        <TableRow>
            <TableIndexCell index={index}/>
            <TableCell className='font-medium'>
                <Link href={`/user/${user.id}`} className='hover:underline'>{user.name}</Link>{isSelf && ' (you)'}
            </TableCell>
            <TableCell className='text-muted-foreground'>{user.email}</TableCell>
            <TableCell>
                {/* Super admins can't change their own role, so there is always one left */}
                <Select items={items} value={roleId} onValueChange={handleChange} disabled={isSelf || isPending}>
                    <SelectTrigger className='w-44' aria-label={`Role of ${user.name}`}>
                        <SelectValue placeholder='No role'/>
                    </SelectTrigger>
                    <SelectContent>
                        {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                    </SelectContent>
                </Select>
                {error && <p className='text-red-500 text-sm'>{error}</p>}
            </TableCell>
        </TableRow>
    )
}

export default function UserList({ users, roles, currentUserId }: { users: User[], roles: Role[], currentUserId: number }){
    const { results, search } = useTableSearch(users, getSearchColumns(roles))

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search users'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead className='w-48'>Role</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((user, index) => <UserRow key={user.id} user={user} index={index} roles={roles} isSelf={user.id === currentUserId}/>)}
                        {results.length === 0 && <TableEmptyRow colSpan={4}>No users match your search.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
