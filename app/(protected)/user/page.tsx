import { Suspense } from 'react'
import UserList from '@/app/components/ui/UserList'
import { UserListSkeleton } from '@/app/components/ui/Skeletons'
import { getRoles, getUsers, verifySuperAdmin } from '@/app/lib/dal'

async function UserListContent(){
    const { userId } = await verifySuperAdmin()
    const [users, roles] = await Promise.all([getUsers(), getRoles()])
    return <UserList users={users} roles={roles.map(({ id, name }) => ({ id, name }))} currentUserId={userId}/>
}

export default function Users(){
    return(
        <Suspense fallback={<UserListSkeleton/>}>
            <UserListContent/>
        </Suspense>
    )
}
