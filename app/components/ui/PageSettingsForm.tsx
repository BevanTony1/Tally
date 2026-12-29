'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import PageTypeField from './PageTypeField'
import UndoResetButtons from './UndoResetButtons'
import type { PageSettingsState } from '@/app/actions/pages'
import { toPageType } from '@/app/lib/page-types'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type PageSettingsFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: PageSettingsState, formData: FormData) => Promise<PageSettingsState>
    page: { id: number, name: string, route: string, type: string }
}

export default function PageSettingsForm({ action: saveAction, page }: PageSettingsFormProps){

    const [data, action, isPending] = useActionState(saveAction, null)
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved: { type: toPageType(page.type) },
        // Without JavaScript the page reloads, so what was chosen comes back from the server
        initial: data?.type ? { type: toPageType(data.type) } : undefined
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
                <FormHeader title={`${page.name} settings`} description={page.route} isUpdated={isChanged}>
                    <ButtonGroup aria-label='Page settings actions'>
                        <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                        <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <PageTypeField className='gap-x-8 lg:grid-cols-2' value={value.type} onChange={(type) => change({ type })}/>
            </FormCard>
        </form>
    )
}
