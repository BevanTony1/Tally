'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import TableSearch from './TableSearch'
import { updateUserRole } from '@/app/actions/users'
import { roleNames, roles, type Role } from '@/app/lib/roles'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type User = { id: number, name: string, email: string, role: Role }

const searchColumns: SearchColumn<User>[] = [
    { key: 'name', label: 'Name', getText: (user) => user.name },
    { key: 'email', label: 'Email', getText: (user) => user.email },
    { key: 'role', label: 'Role', getText: (user) => roles[user.role].label }
]

const items = roleNames.map((role) => ({ value: role, label: roles[role].label }))

function UserRow({ user, isSelf }: { user: User, isSelf: boolean }){
    const [role, setRole] = useOptimistic(user.role)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (newRole: Role | null) => {
        if(!newRole) return
        startTransition(async () => {
            setRole(newRole)
            try {
                const result = await updateUserRole(user.id, newRole)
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
            <TableCell className='font-medium'>
                <Link href={`/user/${user.id}`} className='hover:underline'>{user.name}</Link>{isSelf && ' (you)'}
            </TableCell>
            <TableCell className='text-muted-foreground'>{user.email}</TableCell>
            <TableCell>
                {/* Super admins can't change their own role, so there is always one left */}
                <Select items={items} value={role} onValueChange={handleChange} disabled={isSelf || isPending}>
                    <SelectTrigger className='w-36' aria-label={`Role of ${user.name}`}>
                        <SelectValue/>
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

export default function UserList({ users, currentUserId }: { users: User[], currentUserId: number }){
    const { results, search } = useTableSearch(users, searchColumns)

    return(
        <div className='flex flex-col gap-3'>
            <TableSearch search={search} label='Search users'/>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead className='w-40'>Role</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {results.map((user) => <UserRow key={user.id} user={user} isSelf={user.id === currentUserId}/>)}
                        {results.length === 0 && <TableEmptyRow colSpan={3}>No users match your search.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
