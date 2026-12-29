'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import DatePicker from './DatePicker'
import DeleteDialog from './DeleteDialog'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import { deleteTodo, type TodoFormState } from '@/app/actions/todos'
import { defaultPriority, defaultTodoStatus, priorities, priorityNames, todoStatuses, todoStatusNames, type Priority, type TodoStatus } from '@/app/lib/todo-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

const priorityItems = priorityNames.map((name) => ({ value: name, label: priorities[name].label }))
const statusItems = todoStatusNames.map((name) => ({ value: name, label: todoStatuses[name].label }))

type TodoFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: TodoFormState, formData: FormData) => Promise<TodoFormState>
    // The saved todo, or nothing when creating one
    todo?: { id: number, subject: string, description: string, dueDate: string | null, priority: Priority, status: TodoStatus }
}

export default function TodoForm({ action: saveAction, todo }: TodoFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved: {
            subject: todo?.subject ?? '',
            description: todo?.description ?? '',
            dueDate: todo?.dueDate ?? '',
            priority: todo?.priority ?? defaultPriority,
            status: todo?.status ?? defaultTodoStatus
        },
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

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader title={todo ? `Todo #${todo.id}` : value.subject.trim() || 'New todo'} description={todo?.subject} isUpdated={Boolean(todo) && isChanged}>
                    <ButtonGroup aria-label='Todo actions'>
                        {todo && (
                            <>
                                <DeleteDialog
                                  title='Delete this todo?'
                                  description={<><span className='font-medium text-foreground'>{todo.subject}</span> will be deleted. This can&apos;t be undone.</>}
                                  disabled={isPending}
                                  onDelete={() => deleteTodo(todo.id)}
                                />
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved todo can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(todo) && !isChanged)}>{todo ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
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
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='todo-status'>Status</Label>
                        <Select name='status' items={statusItems} value={value.status} onValueChange={(status) => status && change({ status })}>
                            <SelectTrigger id='todo-status' className='w-full'>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {statusItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {result?.errors?.status && <p className='text-red-500 text-sm'>{result.errors.status[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label id='todo-due-date-label' htmlFor='todo-due-date'>Due date</Label>
                        <DatePicker
                          id='todo-due-date'
                          name='dueDate'
                          labelId='todo-due-date-label'
                          value={value.dueDate}
                          onChange={(dueDate) => change({ dueDate })}
                        />
                        {result?.errors?.dueDate && <p className='text-red-500 text-sm'>{result.errors.dueDate[0]}</p>}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='todo-priority'>Priority</Label>
                        <Select name='priority' items={priorityItems} value={value.priority} onValueChange={(priority) => priority && change({ priority })}>
                            <SelectTrigger id='todo-priority' className='w-full'>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {priorityItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {result?.errors?.priority && <p className='text-red-500 text-sm'>{result.errors.priority[0]}</p>}
                    </div>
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
            </FormCard>
        </form>
    )
}
