'use client'
import { useActionState, useId, useState, type ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import DeleteDialog from './DeleteDialog'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import ImageField from './ImageField'
import UndoResetButtons from './UndoResetButtons'
import { deleteDocument, type DocumentFormState } from '@/app/actions/documents'
import { fieldInputName, type DocumentData, type Field } from '@/app/lib/field-types'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type InputValue = string | boolean

function toInputValues(fields: Field[], data: DocumentData = {}){
    return Object.fromEntries(fields.map((field): [string, InputValue] => {
        const value = data[field.id]
        return [String(field.id), field.type === 'checkbox' ? value === true : String(value ?? '')]
    }))
}

type FieldInputProps = {
    id: string
    field: Field
    value: InputValue | undefined
    disabled: boolean
    // isTyping tells typing apart from picking a value
    onChange: (value: InputValue, isTyping: boolean) => void
    onReading: (isReading: boolean) => void
}

function FieldInput({ id, field, value, disabled, onChange, onReading }: FieldInputProps){
    const name = fieldInputName(field.id)
    const text = typeof value === 'string' ? value : ''
    const common = { id, name, required: field.required }
    const typed = { ...common, value: text, onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value, true) }

    switch(field.type){
        case 'textarea':
            return <Textarea {...typed} maxLength={10000}/>
        case 'number':
            return <Input {...typed} type='number' step='any' className='dark:scheme-dark'/>
        case 'date':
            return <Input {...typed} type='date' className='dark:scheme-dark'/>
        case 'checkbox':
            return <input id={id} name={name} type='checkbox' checked={value === true} onChange={(event) => onChange(event.target.checked, false)} className='size-4 accent-primary dark:scheme-dark'/>
        case 'image':
            return <ImageField id={id} name={name} label={field.label} value={text} onChange={(next) => onChange(next, false)} onReading={onReading}/>
        case 'select': {
            const items = field.options.map((option) => ({ value: option, label: option }))
            return(
                // Read only keeps sending the value, which a disabled one doesn't
                <Select name={name} required={field.required} readOnly={disabled} value={text || null} onValueChange={(option) => onChange(option ?? '', false)} items={items}>
                    <SelectTrigger id={id} className='w-full' disabled={disabled}>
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
            return <Input {...typed} type='text' maxLength={255}/>
    }
}

type DocumentFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: DocumentFormState, formData: FormData) => Promise<DocumentFormState>
    page: { id: number, name: string, route: string, type: string }
    fields: Field[]
    // The saved document, or nothing when creating one
    document?: { id: number, data: DocumentData, updatedAt: Date }
    // What a new document starts with
    defaults?: DocumentData
    // Dropdowns that can't be changed, by field id, with the reason
    locked?: Record<string, string>
    canDelete?: boolean
}

export default function DocumentForm({ action: saveAction, page, fields, document, defaults, locked, canDelete }: DocumentFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    // How many pictures are being read. Saving before that is done would leave them out.
    const [readingCount, setReadingCount] = useState(0)
    const formId = useId()
    const isSingle = page.type === 'single'
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved: toInputValues(fields, document?.data ?? defaults),
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs && toInputValues(fields, data.inputs),
        version: document?.updatedAt.getTime()
    })

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title={isSingle ? page.name : document ? `${page.name} #${document.id}` : `New ${page.name}`} isUpdated={Boolean(document) && isChanged}>
                    <ButtonGroup aria-label='Entry actions'>
                        {!isSingle && document && canDelete && (
                            <DeleteDialog
                              title='Delete this entry?'
                              description={<><span className='font-medium text-foreground'>{page.name} #{document.id}</span> will be deleted. This can&apos;t be undone.</>}
                              disabled={isPending}
                              onDelete={() => deleteDocument(page.id, document.id)}
                            />
                        )}
                        {/* A new entry has no saved version to go back to */}
                        {document && <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>}
                        {/* A saved entry can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || readingCount > 0 || (Boolean(document) && !isChanged)}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p role='status' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2 2xl:grid-cols-3'>
                    {fields.map((field) => (
                        <div key={field.id} className={field.type === 'textarea' ? 'col-span-full grid content-start gap-2' : 'grid content-start gap-2'}>
                            <Label htmlFor={`${formId}-${field.id}`}>{field.label}{field.required && <span className='text-red-500'>*</span>}</Label>
                            <FieldInput id={`${formId}-${field.id}`} field={field} value={value[field.id]} disabled={locked?.[field.id] !== undefined} onChange={(next, isTyping) => change({ [field.id]: next }, isTyping ? String(field.id) : undefined)} onReading={(isReading) => setReadingCount((count) => count + (isReading ? 1 : -1))}/>
                            {locked?.[field.id] && <p className='text-sm text-muted-foreground'>{locked[field.id]}</p>}
                            {result?.errors?.[field.id] && <p className='text-red-500 text-sm'>{result.errors[field.id]}</p>}
                        </div>
                    ))}
                </div>
            </FormCard>
        </form>
    )
}
