import { Suspense } from 'react'
import UserForm from '@/app/components/ui/UserForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getRoles, getUsers } from '@/app/lib/dal'
import { roleKeys } from '@/app/lib/roles'

async function NewUserContent(){
    // Only super admins get past this
    const [users, roles] = await Promise.all([getUsers(), getRoles()])
    // The key starts a fresh form once a user was created
    return <UserForm key={users.at(-1)?.id} roles={roles.map(({ id, name }) => ({ id, name }))} defaultRoleId={roles.find((role) => role.key === roleKeys.signUp)?.id}/>
}

export default function NewUser(){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewUserContent/>
        </Suspense>
    )
}
