'use client'
import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import IconSelect from './IconSelect'
import PageTypeField from './PageTypeField'
import { createPage } from '@/app/actions/pages'
import { defaultPageIcon } from '@/app/lib/page-icons'
import { defaultPageType, toPageType } from '@/app/lib/page-types'

type PageFormProps = {
    titles: { id: number, name: string }[]
}

function PageFormFields({ titles, onCancel }: PageFormProps & { onCancel: () => void }){

    const [data, action, isPending] = useActionState(createPage, null)
    const items = titles.map((title) => ({ value: String(title.id), label: title.name }))

    if(titles.length === 0){
        return <p>Pages are grouped under titles. <Link href='/title' className='underline'>Create a title</Link> first.</p>
    }

    return(
        <form action={action} className='flex max-w-sm flex-col gap-6'>
            <div className='grid gap-2'>
                <Label htmlFor='name'>Page Name</Label>
                <Input
                  id='name'
                  name='name'
                  type='text'
                  placeholder='Name'
                  defaultValue={data?.inputs?.name}
                  required
                />
                {data?.errors?.name && <p className='text-red-500 text-sm'>{data.errors.name[0]}</p>}
            </div>

            <div className='grid gap-2'>
                <Label htmlFor='route'>Route</Label>
                <Input
                  id='route'
                  name='route'
                  type='text'
                  placeholder='/dashboard'
                  defaultValue={data?.inputs?.route}
                  required
                />
                {data?.errors?.route && <p className='text-red-500 text-sm'>{data.errors.route[0]}</p>}
            </div>

            <div className='grid gap-2'>
                <Label htmlFor='titleId'>Title</Label>
                <Select name='titleId' items={items} required>
                    <SelectTrigger id='titleId' className='w-full'>
                        <SelectValue placeholder='Select a title'/>
                    </SelectTrigger>
                    <SelectContent>
                        {items.map((item) => (
                            <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {data?.errors?.titleId && <p className='text-red-500 text-sm'>{data.errors.titleId[0]}</p>}
            </div>

            <div className='grid gap-2'>
                <Label htmlFor='icon'>Icon</Label>
                <IconSelect id='icon' name='icon' defaultValue={defaultPageIcon} className='w-full'/>
                {data?.errors?.icon && <p className='text-red-500 text-sm'>{data.errors.icon[0]}</p>}
            </div>

            <PageTypeField
              defaultValue={data?.inputs ? toPageType(data.inputs.type) : defaultPageType}
              error={data?.errors?.type?.[0]}
            />

            {data?.message && <p className='text-red-500 text-sm'>{data.message}</p>}
            <div className='flex gap-2'>
                <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                <Button variant='outline' nativeButton={false} render={<Link href='/page'/>} onClick={onCancel}>Cancel</Button>
            </div>
        </form>
    )
}

// Next.js keeps a screen's state after you leave it, so Cancel starts a fresh form to discard what was typed
export default function PageForm(props: PageFormProps){
    const [version, setVersion] = useState(0)
    return <PageFormFields key={version} {...props} onCancel={() => setVersion(version + 1)}/>
}
