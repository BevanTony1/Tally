import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import RoleForm from '@/app/components/ui/RoleForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveRole } from '@/app/actions/roles'
import { getPagesForRoles, getRole, verifySuperAdmin } from '@/app/lib/dal'
import { roleKeys } from '@/app/lib/roles'

async function EditRoleContent({ params }: { params: Promise<{ id: string }> }){
    await verifySuperAdmin()
    const { id } = await params
    const role = /^[1-9]\d{0,8}$/.test(id) ? await getRole(Number(id)) : undefined
    // Super admins can always do everything, so there is nothing to change
    if(!role || role.key === roleKeys.superAdmin) notFound()
    // The key starts a fresh form once something was saved
    return(
        <RoleForm
          key={`${role.id}-${role.updatedAt.getTime()}`}
          action={saveRole.bind(null, role.id)}
          pages={await getPagesForRoles()}
          role={{ id: role.id, name: role.name, pages: role.pages, userCount: role.userCount, isForSignUps: role.key === roleKeys.signUp }}
        />
    )
}

export default function EditRole({ params }: PageProps<'/role/[id]'>){
    return(
        <Suspense fallback={<FormSkeleton fields={1} isUpdate/>}>
            <EditRoleContent params={params}/>
        </Suspense>
    )
}
