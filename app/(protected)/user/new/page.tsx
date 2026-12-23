import { Suspense } from 'react'
import UserForm from '@/app/components/ui/UserForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { getUsers } from '@/app/lib/dal'

async function NewUserContent(){
    // Only super admins get past this
    const users = await getUsers()
    // The key starts a fresh form once a user was created
    return <UserForm key={users.at(-1)?.id}/>
}

export default function NewUser(){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewUserContent/>
        </Suspense>
    )
}
