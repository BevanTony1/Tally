import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PasswordForm from '@/app/components/ui/PasswordForm'
import { AccountSkeleton } from '@/app/components/ui/Skeletons'
import UserEditForm from '@/app/components/ui/UserEditForm'
import { setUserPassword, updateUser } from '@/app/actions/users'
import { getUser, verifySuperAdmin } from '@/app/lib/dal'

async function EditUserContent({ params }: { params: Promise<{ id: string }> }){
    const { userId } = await verifySuperAdmin()
    const { id } = await params
    const user = /^[1-9]\d{0,8}$/.test(id) ? await getUser(Number(id)) : undefined
    if(!user) notFound()
    const isSelf = user.id === userId
    // The keys start a fresh form once it was saved, and leave the other one as it is
    return(
        <div className='flex flex-col gap-10'>
            <UserEditForm key={`user-${user.id}-${user.name}-${user.email}`} user={{ id: user.id, name: user.name, email: user.email }} action={updateUser.bind(null, user.id)} isSelf={isSelf}/>
            {isSelf
                ? <p className='text-sm text-muted-foreground'>Change your own password on your <Link href='/profile' className='underline'>profile</Link>.</p>
                : (
                    <PasswordForm
                      key={`password-${user.id}-${user.sessionVersion}`}
                      title='Set new password'
                      description='This signs them out everywhere. Tell them the new password yourself, the app doesn&apos;t send it.'
                      action={setUserPassword.bind(null, user.id)}
                    />
                )}
        </div>
    )
}

export default function EditUser({ params }: PageProps<'/user/[id]'>){
    return(
        <Suspense fallback={<AccountSkeleton passwordFields={2}/>}>
            <EditUserContent params={params}/>
        </Suspense>
    )
}
