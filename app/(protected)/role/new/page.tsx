import { Suspense } from 'react'
import RoleForm from '@/app/components/ui/RoleForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveRole } from '@/app/actions/roles'
import { getPagesForRoles, getRoles } from '@/app/lib/dal'

async function NewRoleContent(){
    const [roles, pages] = await Promise.all([getRoles(), getPagesForRoles()])
    // The key starts a fresh form once a role was created
    return <RoleForm key={roles.at(-1)?.id} action={saveRole.bind(null, null)} pages={pages}/>
}

export default function NewRole(){
    return(
        <Suspense fallback={<FormSkeleton fields={1}/>}>
            <NewRoleContent/>
        </Suspense>
    )
}
