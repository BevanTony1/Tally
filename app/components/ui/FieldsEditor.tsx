'use client'
import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import FieldForm from './FieldForm'
import { deleteField, moveField } from '@/app/actions/fields'
import { fieldTypes, type Field } from '@/app/lib/field-types'

type FieldsEditorProps = {
    pageId: number
    fields: Field[]
}

export default function FieldsEditor({ pageId, fields }: FieldsEditorProps){
    const [editingId, setEditingId] = useState<number | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleDelete = (field: Field) => {
        if(!window.confirm(`Delete the field "${field.label}"? Its saved values will no longer be shown.`)) return
        startTransition(() => deleteField(field.id))
    }

    return(
        <section className='grid max-w-2xl gap-4'>
            <div className='grid gap-1'>
                <h2 className='font-medium'>Fields</h2>
                <p className='text-sm text-muted-foreground'>What users fill in on this page.</p>
            </div>
            {fields.length > 0 && (
                <ul className='divide-y rounded-lg border'>
                    {fields.map((field, index) => (
                        <li key={field.id} className='p-3'>
                            {editingId === field.id ? (
                                <FieldForm pageId={pageId} field={field} onDone={() => setEditingId(null)}/>
                            ) : (
                                <div className='flex items-center justify-between gap-2'>
                                    <div className='grid min-w-0'>
                                        <span className='truncate text-sm font-medium'>{field.label}</span>
                                        <span className='truncate text-xs text-muted-foreground'>
                                            {[fieldTypes[field.type].label, field.required && 'Required', field.options.join(', ')].filter(Boolean).join(' · ')}
                                        </span>
                                    </div>
                                    <div className='flex shrink-0'>
                                        <Button size='sm' variant='ghost' aria-label={`Move ${field.label} up`} disabled={isPending || index === 0} onClick={() => startTransition(() => moveField(field.id, 'up'))}><ArrowUp/></Button>
                                        <Button size='sm' variant='ghost' aria-label={`Move ${field.label} down`} disabled={isPending || index === fields.length - 1} onClick={() => startTransition(() => moveField(field.id, 'down'))}><ArrowDown/></Button>
                                        <Button size='sm' variant='ghost' aria-label={`Edit ${field.label}`} disabled={isPending} onClick={() => setEditingId(field.id)}><Pencil/></Button>
                                        <Button size='sm' variant='ghost' aria-label={`Delete ${field.label}`} disabled={isPending} onClick={() => handleDelete(field)}><Trash2/></Button>
                                    </div>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <div className='grid gap-4 rounded-lg border p-3'>
                <h3 className='text-sm font-medium'>Add a field</h3>
                <FieldForm pageId={pageId}/>
            </div>
        </section>
    )
}
