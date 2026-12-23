'use client'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { CreateTitle } from '@/app/actions/title'
import { useActionState } from 'react'

export default function Title(){

    const [data, action, isPending] = useActionState(CreateTitle, null)

    return(
        <form action={action} className='flex max-w-sm flex-col gap-6'>
            <div className='grid gap-2'>
                <Label htmlFor='title'>Title</Label>
                <Input
                  id='title'
                  name='title'
                  required
                  placeholder='Title'
                  type='text'
                  defaultValue={data?.inputs?.title}
                />
                {data?.errors?.title && <p className='text-red-500 text-sm'>{data.errors.title[0]}</p>}
            </div>
            {data?.message && <p className='text-sm'>{data.message}</p>}
            <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
        </form>
    )
}
