'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import DatePicker from './DatePicker'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import UndoResetButtons from './UndoResetButtons'
import type { InvoiceFormState } from '@/app/actions/invoices'
import type { InvoiceEditValues } from '@/app/lib/invoice-options'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type InvoiceEditFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: InvoiceFormState, formData: FormData) => Promise<InvoiceFormState>
    invoice: InvoiceEditValues
    // Another one after every save, also by someone else
    version: number
}

// The only things that can still change after adding an invoice
export default function InvoiceEditForm({ action: saveAction, invoice, version }: InvoiceEditFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    // What the form started with
    const [start, setStart] = useState<{ round: number, version: number, data: InvoiceFormState }>({ round: 0, version, data: null })
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<InvoiceEditValues>({
        saved: { dueDate: invoice.dueDate, note: invoice.note },
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.success ? undefined : data?.inputs,
        version: start.round
    })
    // Starts over once this form was saved. What someone else saved only shows when nothing was changed here, so nobody loses what they typed.
    if((data?.success && data !== start.data) || (!isChanged && version !== start.version)) setStart({ round: start.round + 1, version, data })

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }
    const errorText = (key: keyof InvoiceEditValues) => result?.errors?.[key] && <p className='text-red-500 text-sm'>{result.errors[key]}</p>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <FormCard>
                <FormHeader level={2} title='Due date and note' description='The rest of an invoice can&apos;t be changed.' isUpdated={isChanged}>
                    <ButtonGroup aria-label='Invoice actions'>
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                        <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p role='alert' className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label id='invoice-due-date-label' htmlFor='invoice-due-date'>Due date</Label>
                        <DatePicker id='invoice-due-date' name='dueDate' labelId='invoice-due-date-label' value={value.dueDate} onChange={(dueDate) => change({ dueDate })}/>
                        {errorText('dueDate')}
                    </div>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='invoice-note'>Note</Label>
                        <Textarea id='invoice-note' name='note' placeholder='Printed on the invoice, like how to pay' value={value.note} onChange={(event) => change({ note: event.target.value }, 'note')} maxLength={5000} rows={2}/>
                        {errorText('note')}
                    </div>
                </div>
            </FormCard>
        </form>
    )
}
