'use client'
import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import PageTypeField from './PageTypeField'
import { updatePageSettings } from '@/app/actions/pages'
import { toPageType } from '@/app/lib/page-types'

type PageSettingsFormProps = {
    page: { id: number, name: string, route: string, type: string }
}

function PageSettingsFormFields({ page, onCancel }: PageSettingsFormProps & { onCancel: () => void }){

    const [data, action, isPending] = useActionState(updatePageSettings.bind(null, page.id), null)

    return(
        <form action={action} className='flex max-w-sm flex-col gap-6'>
            <div className='grid gap-1'>
                <h1 className='font-medium'>{page.name} settings</h1>
                <p className='text-sm text-muted-foreground'>{page.route}</p>
            </div>
            <PageTypeField defaultValue={toPageType(page.type)}/>
            {data?.message && <p className='text-red-500 text-sm'>{data.message}</p>}
            <div className='flex gap-2'>
                <Button type='submit' disabled={isPending}>{isPending ? 'Saving...' : 'Save'}</Button>
                <Button variant='outline' nativeButton={false} render={<Link href='/page'/>} onClick={onCancel}>Cancel</Button>
            </div>
        </form>
    )
}

// Next.js keeps a screen's state after you leave it, so Cancel starts a fresh form to discard what was typed
export default function PageSettingsForm(props: PageSettingsFormProps){
    const [version, setVersion] = useState(0)
    return <PageSettingsFormFields key={version} {...props} onCancel={() => setVersion(version + 1)}/>
}
