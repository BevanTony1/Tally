'use client'
import { useActionState, useId, useState, useTransition } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { deleteDocument, saveDocument } from '@/app/actions/documents'
import { fieldInputName, type DocumentData, type Field, type FieldValue } from '@/app/lib/field-types'

function FieldInput({ id, field, value }: { id: string, field: Field, value: FieldValue | undefined }){
    const name = fieldInputName(field.id)
    const text = value === null || value === undefined ? '' : String(value)
    const common = { id, name, required: field.required }

    switch(field.type){
        case 'textarea':
            return <Textarea {...common} defaultValue={text} maxLength={10000}/>
        case 'number':
            return <Input {...common} type='number' step='any' defaultValue={text} className='dark:scheme-dark'/>
        case 'date':
            return <Input {...common} type='date' defaultValue={text} className='dark:scheme-dark'/>
        case 'checkbox':
            return <input id={id} name={name} type='checkbox' defaultChecked={value === true} className='size-4 accent-primary dark:scheme-dark'/>
        case 'select': {
            const items = field.options.map((option) => ({ value: option, label: option }))
            return(
                <Select name={name} required={field.required} defaultValue={text || null} items={items}>
                    <SelectTrigger id={id} className='w-full'>
                        <SelectValue placeholder='Select...'/>
                    </SelectTrigger>
                    <SelectContent>
                        {!field.required && <SelectItem value={null}>None</SelectItem>}
                        {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                    </SelectContent>
                </Select>
            )
        }
        default:
            return <Input {...common} type='text' defaultValue={text} maxLength={255}/>
    }
}

type DocumentFormProps = {
    page: { id: number, name: string, route: string, type: string }
    fields: Field[]
    // The saved document, or nothing when creating one
    document?: { id: number, data: DocumentData }
}

function DocumentFormFields({ page, fields, document, onCancel }: DocumentFormProps & { onCancel: () => void }){
    const [data, action, isPending] = useActionState(saveDocument.bind(null, page.id, document?.id ?? null), null)
    const [isDeleting, startDeleting] = useTransition()
    const formId = useId()
    const isSingle = page.type === 'single'
    const values = data?.inputs ?? document?.data ?? {}

    const handleDelete = () => {
        if(!document || !window.confirm('Delete this entry? This cannot be undone.')) return
        startDeleting(() => deleteDocument(page.id, document.id))
    }

    return(
        <form action={action} className='flex max-w-sm flex-col gap-6'>
            <h1 className='font-medium'>{isSingle ? page.name : document ? `${page.name} #${document.id}` : `New ${page.name}`}</h1>
            {fields.map((field) => (
                <div key={field.id} className='grid gap-2'>
                    <Label htmlFor={`${formId}-${field.id}`}>{field.label}{field.required && <span className='text-red-500'>*</span>}</Label>
                    <FieldInput id={`${formId}-${field.id}`} field={field} value={values[field.id]}/>
                    {data?.errors?.[field.id] && <p className='text-red-500 text-sm'>{data.errors[field.id]}</p>}
                </div>
            ))}
            {data?.message && <p role='status' className={data.success ? 'text-sm' : 'text-red-500 text-sm'}>{data.message}</p>}
            <div className='flex gap-2'>
                <Button type='submit' disabled={isPending || isDeleting}>{isPending ? 'Saving...' : 'Save'}</Button>
                {!isSingle && <Button variant='outline' nativeButton={false} render={<Link href={page.route}/>} onClick={onCancel}>Cancel</Button>}
                {!isSingle && document && (
                    <Button variant='destructive' className='ml-auto' onClick={handleDelete} disabled={isPending || isDeleting}>{isDeleting ? 'Deleting...' : 'Delete'}</Button>
                )}
            </div>
        </form>
    )
}

// Next.js keeps a screen's state after you leave it, so Cancel starts a fresh form to discard what was typed
export default function DocumentForm(props: DocumentFormProps){
    const [version, setVersion] = useState(0)
    return <DocumentFormFields key={version} {...props} onCancel={() => setVersion(version + 1)}/>
}
