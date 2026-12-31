'use client'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { ShiftNoteState } from '@/app/actions/shifts'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type ShiftNoteFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: ShiftNoteState, formData: FormData) => Promise<ShiftNoteState>
    note: string
}

export default function ShiftNoteForm({ action: saveAction, note }: ShiftNoteFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({ saved: { note }, initial: data ? { note: data.note } : undefined })

    // The value lives in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader level={2} title='Note' description='The only thing that can still be changed.' isUpdated={isChanged}>
                    <ButtonGroup aria-label='Note actions'>
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={reset}/>
                        <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                {data?.message && <p role='alert' className='text-red-500 text-sm'>{data.message}</p>}
                <div className='grid gap-2'>
                    <Label htmlFor='shift-note' className='sr-only'>Note</Label>
                    <Input id='shift-note' name='note' type='text' placeholder='Why the cash was different' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} autoComplete='off' maxLength={255}/>
                </div>
            </FormCard>
        </form>
    )
}
