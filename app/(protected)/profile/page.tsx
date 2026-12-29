import { Suspense } from 'react'
import PasswordForm from '@/app/components/ui/PasswordForm'
import ProfileForm from '@/app/components/ui/ProfileForm'
import { AccountSkeleton } from '@/app/components/ui/Skeletons'
import { changePassword } from '@/app/actions/profile'
import { getUserData } from '@/app/lib/dal'

async function ProfileContent(){
    const { name, email, sessionVersion } = await getUserData()
    // The keys start a fresh form once it was saved, and leave the other one as it is
    return(
        <div className='flex flex-col gap-10'>
            <ProfileForm key={`profile-${name}`} user={{ name, email }}/>
            <PasswordForm
              key={`password-${sessionVersion}`}
              title='Change password'
              description='This signs you out everywhere else.'
              action={changePassword}
              asksCurrent
            />
        </div>
    )
}

export default function Profile(){
    return(
        <Suspense fallback={<AccountSkeleton passwordFields={3}/>}>
            <ProfileContent/>
        </Suspense>
    )
}
