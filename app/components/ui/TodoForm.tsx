'use client'
import { useActionState, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import { deleteTodo, saveTodo } from '@/app/actions/todos'
import { useFormHistory } from '@/hooks/use-form-history'

type TodoFormProps = {
    // The saved todo, or nothing when creating one
    todo?: { id: number, subject: string, description: string, done: boolean }
}

export default function TodoForm({ todo }: TodoFormProps){
    const [data, action, isSaving] = useActionState(saveTodo.bind(null, todo?.id ?? null), null)
    const [isDeleting, startDeleting] = useTransition()
    const isPending = isSaving || isDeleting
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved: { subject: todo?.subject ?? '', description: todo?.description ?? '', done: todo?.done ?? false },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs
    })

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    const handleDelete = () => {
        if(!todo || !window.confirm('Delete this todo? This cannot be undone.')) return
        startDeleting(() => deleteTodo(todo.id))
    }

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()} className='flex flex-col gap-6'>
            <FormHeader title={todo ? `Todo #${todo.id}` : value.subject.trim() || 'New todo'} description={todo?.subject} isUpdated={Boolean(todo) && isChanged}>
                {todo && (
                    <>
                        <Button variant='destructive' onClick={handleDelete} disabled={isPending}>{isDeleting ? 'Deleting...' : 'Delete'}</Button>
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                    </>
                )}
                {/* A saved todo can only be saved again once something changed */}
                <Button type='submit' disabled={isPending || (Boolean(todo) && !isChanged)}>{todo ? (isSaving ? 'Saving...' : 'Save') : (isSaving ? 'Submitting...' : 'Submit')}</Button>
            </FormHeader>
            {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
            <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                <div className='grid content-start gap-2'>
                    <Label htmlFor='todo-subject'>Subject</Label>
                    <Input
                      id='todo-subject'
                      name='subject'
                      type='text'
                      placeholder='What needs to be done?'
                      value={value.subject}
                      onChange={(event) => change({ subject: event.target.value }, 'subject')}
                      maxLength={255}
                      required
                    />
                    {result?.errors?.subject && <p className='text-red-500 text-sm'>{result.errors.subject[0]}</p>}
                </div>
                {todo && (
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='todo-done'>Done</Label>
                        <div className='flex h-8 items-center'>
                            <Checkbox id='todo-done' name='done' checked={value.done} onCheckedChange={(done) => change({ done })}/>
                        </div>
                    </div>
                )}
                <div className='col-span-full grid content-start gap-2'>
                    <Label htmlFor='todo-description'>Description</Label>
                    <Textarea
                      id='todo-description'
                      name='description'
                      placeholder='Add more details'
                      value={value.description}
                      onChange={(event) => change({ description: event.target.value }, 'description')}
                      maxLength={5000}
                      rows={5}
                    />
                    {result?.errors?.description && <p className='text-red-500 text-sm'>{result.errors.description[0]}</p>}
                </div>
            </div>
        </form>
    )
}
