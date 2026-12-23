'use client'
import { useActionState, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { createField, updateField, type FieldFormState } from '@/app/actions/fields'
import { fieldTypeNames, fieldTypes, type Field, type FieldType } from '@/app/lib/field-types'

type FieldFormProps = {
    pageId: number
    // The field to edit, or nothing to add a new one
    field?: Field
    onDone?: () => void
}

const typeItems = fieldTypeNames.map((type) => ({ value: type, label: fieldTypes[type].label }))

export default function FieldForm({ pageId, field, onDone }: FieldFormProps){
    const id = useId()
    const [type, setType] = useState<FieldType>(field?.type ?? 'text')
    const [data, action, isPending] = useActionState(async (prevState: FieldFormState, formData: FormData) => {
        const result = field ? await updateField(field.id, prevState, formData) : await createField(pageId, prevState, formData)
        if(result?.success) onDone?.()
        return result
    }, null)

    return(
        <form action={action} className='grid gap-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
                <div className='grid content-start gap-2'>
                    <Label htmlFor={`${id}-label`}>Label</Label>
                    <Input id={`${id}-label`} name='label' placeholder='Due date' defaultValue={data?.inputs?.label ?? field?.label} required/>
                    {data?.errors?.label && <p className='text-red-500 text-sm'>{data.errors.label[0]}</p>}
                </div>
                <div className='grid content-start gap-2'>
                    <Label htmlFor={`${id}-type`}>Type</Label>
                    {/* The type is fixed once a field exists, because its saved values depend on it */}
                    <Select name='type' items={typeItems} value={type} onValueChange={(value) => { if(value) setType(value) }} disabled={Boolean(field)}>
                        <SelectTrigger id={`${id}-type`} className='w-full'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            {typeItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    {data?.errors?.type && <p className='text-red-500 text-sm'>{data.errors.type[0]}</p>}
                </div>
            </div>
            {type === 'select' && (
                <div className='grid gap-2'>
                    <Label htmlFor={`${id}-options`}>Choices, one per line</Label>
                    <Textarea id={`${id}-options`} name='options' placeholder={'Open\nDone'} defaultValue={data?.inputs?.options ?? field?.options.join('\n')} required/>
                    {data?.errors?.options && <p className='text-red-500 text-sm'>{data.errors.options[0]}</p>}
                </div>
            )}
            {type !== 'checkbox' && (
                <label className='flex items-center gap-2 text-sm'>
                    <input type='checkbox' name='required' defaultChecked={data?.inputs?.required ?? field?.required} className='size-4 accent-primary dark:scheme-dark'/>
                    Required
                </label>
            )}
            {data?.message && <p className='text-red-500 text-sm'>{data.message}</p>}
            <div className='flex gap-2'>
                <Button type='submit' size='sm' disabled={isPending}>{isPending ? 'Saving...' : field ? 'Save field' : 'Add field'}</Button>
                {field && <Button size='sm' variant='outline' onClick={onDone} disabled={isPending}>Cancel</Button>}
            </div>
        </form>
    )
}
