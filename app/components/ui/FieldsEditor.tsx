'use client'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { fieldTypeNames, fieldTypes, type DraftField } from '@/app/lib/field-types'

const typeItems = fieldTypeNames.map((type) => ({ value: type, label: fieldTypes[type].label }))

let newFieldCount = 0

type FieldsEditorProps = {
    fields: DraftField[]
    // typingIn names the input when the change comes from typing
    onChange: (fields: DraftField[], typingIn?: string) => void
    // The fields as last saved, to tell which ones this edit removes
    savedFields?: DraftField[]
    // By draft key
    errors?: Record<string, string>
}

// Edits a page's fields as a draft. The surrounding form submits them together with the page.
export default function FieldsEditor({ fields, onChange, savedFields = [], errors = {} }: FieldsEditorProps){
    const removedFields = savedFields.filter((saved) => !fields.some((field) => field.id === saved.id))

    const updateField = (key: string, changes: Partial<DraftField>, typingIn?: string) => {
        onChange(fields.map((field) => field.key === key ? { ...field, ...changes } : field), typingIn)
    }
    const moveField = (index: number, step: 1 | -1) => {
        const moved = [...fields]
        moved.splice(index + step, 0, ...moved.splice(index, 1))
        onChange(moved)
    }
    const addField = () => {
        newFieldCount += 1
        onChange([...fields, { key: `new-${newFieldCount}`, id: null, label: '', type: 'text', required: false, options: '' }])
    }

    return(
        <div className='grid grid-cols-1 gap-4'>
            <input type='hidden' name='fields' value={JSON.stringify(fields)}/>
            <input type='hidden' name='deletedFieldIds' value={JSON.stringify(removedFields.map((field) => field.id))}/>
            {fields.length === 0 ? (
                <p className='rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground'>No fields yet. Add what users should fill in on this page.</p>
            ) : (
                <div className='rounded-lg border'>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Label</TableHead>
                                <TableHead className='w-44'>Type</TableHead>
                                <TableHead className='w-20'>Required</TableHead>
                                <TableHead className='w-32'><span className='sr-only'>Actions</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {fields.map((field, index) => {
                                const name = field.label || `field ${index + 1}`
                                return(
                                    <TableRow key={field.key}>
                                        <TableCell className='align-top'>
                                            <div className='grid min-w-40 gap-2'>
                                                <Input
                                                  aria-label={`Label of field ${index + 1}`}
                                                  placeholder='Due date'
                                                  value={field.label}
                                                  maxLength={255}
                                                  autoFocus={field.id === null && !field.label}
                                                  aria-invalid={Boolean(errors[field.key])}
                                                  onChange={(event) => updateField(field.key, { label: event.target.value }, `${field.key}-label`)}
                                                  onKeyDown={(event) => { if(event.key === 'Enter') event.preventDefault() }}
                                                />
                                                {field.type === 'select' && (
                                                    <Textarea
                                                      aria-label={`Choices of ${name}, one per line`}
                                                      placeholder={'One choice per line'}
                                                      value={field.options}
                                                      onChange={(event) => updateField(field.key, { options: event.target.value }, `${field.key}-options`)}
                                                    />
                                                )}
                                                {errors[field.key] && <p className='text-red-500 text-sm'>{errors[field.key]}</p>}
                                            </div>
                                        </TableCell>
                                        <TableCell className='align-top'>
                                            {/* The type is fixed once a field is saved, because its values depend on it */}
                                            <Select items={typeItems} value={field.type} onValueChange={(type) => { if(type) updateField(field.key, { type }) }} disabled={field.id !== null}>
                                                <SelectTrigger aria-label={`Type of ${name}`} className='w-full'>
                                                    <SelectValue/>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {typeItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell className='align-top'>
                                            {field.type !== 'checkbox' && (
                                                <input
                                                  type='checkbox'
                                                  aria-label={`${name} is required`}
                                                  checked={field.required}
                                                  onChange={(event) => updateField(field.key, { required: event.target.checked })}
                                                  className='mt-2 size-4 accent-primary dark:scheme-dark'
                                                />
                                            )}
                                        </TableCell>
                                        <TableCell className='align-top'>
                                            <div className='flex justify-end'>
                                                <Button size='sm' variant='ghost' aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => moveField(index, -1)}><ArrowUp/></Button>
                                                <Button size='sm' variant='ghost' aria-label={`Move ${name} down`} disabled={index === fields.length - 1} onClick={() => moveField(index, 1)}><ArrowDown/></Button>
                                                <Button size='sm' variant='ghost' aria-label={`Delete ${name}`} onClick={() => onChange(fields.filter((other) => other.key !== field.key))}><Trash2/></Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}
            {removedFields.length > 0 && (
                <p className='text-sm text-muted-foreground'>Saving will delete {removedFields.map((field) => field.label).join(', ')} and hide the values already filled in.</p>
            )}
            <Button size='sm' variant='outline' className='w-fit' onClick={addField}><Plus/> Add field</Button>
        </div>
    )
}
