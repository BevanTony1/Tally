import { Suspense } from 'react'
import RoleList from '@/app/components/ui/RoleList'
import { RoleListSkeleton } from '@/app/components/ui/Skeletons'
import { getRoles } from '@/app/lib/dal'

async function RoleListContent(){
    // Only super admins get past this
    return <RoleList roles={await getRoles()}/>
}

export default function Roles(){
    return(
        <Suspense fallback={<RoleListSkeleton/>}>
            <RoleListContent/>
        </Suspense>
    )
}
