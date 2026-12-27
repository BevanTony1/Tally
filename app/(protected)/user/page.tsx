import { Suspense } from 'react'
import UserList from '@/app/components/ui/UserList'
import { UserListSkeleton } from '@/app/components/ui/Skeletons'
import { getUsers, verifySuperAdmin } from '@/app/lib/dal'

async function UserListContent(){
    const { userId } = await verifySuperAdmin()
    return <UserList users={await getUsers()} currentUserId={userId}/>
}

export default function Users(){
    return(
        <Suspense fallback={<UserListSkeleton/>}>
            <UserListContent/>
        </Suspense>
    )
}
