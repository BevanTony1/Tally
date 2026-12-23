'use client'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import FormHeader from './FormHeader'
import FieldsEditor from './FieldsEditor'
import PageTypeField from './PageTypeField'
import UndoResetButtons from './UndoResetButtons'
import { updatePageSettings } from '@/app/actions/pages'
import { toDraftField, type Field } from '@/app/lib/field-types'
import { toPageType } from '@/app/lib/page-types'
import { useFormHistory } from '@/hooks/use-form-history'

type PageSettingsFormProps = {
    page: { id: number, name: string, route: string, type: string }
    // Nothing for pages that have their own screen in the code
    fields?: Field[]
}

export default function PageSettingsForm({ page, fields }: PageSettingsFormProps){

    const [data, action, isPending] = useActionState(updatePageSettings.bind(null, page.id), null)
    const [saved] = useState(() => ({ type: toPageType(page.type), fields: fields?.map(toDraftField) ?? [] }))
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved,
        // Without JavaScript the page reloads, so what was chosen comes back from the server
        initial: data?.type ? { ...saved, type: toPageType(data.type) } : undefined
    })
    const [tab, setTab] = useState('fields')

    // When the server rejects a field, open its tab
    const [handledData, setHandledData] = useState(data)
    if(data !== handledData){
        setHandledData(data)
        if(data?.fieldErrors) setTab('fields')
    }

    // Undo can change something on the other tab, so show that tab
    const handleUndo = () => {
        if(previous) setTab(previous.fields !== value.fields ? 'fields' : 'general')
        undo()
    }
    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    const typeField = <PageTypeField className='gap-x-8 lg:grid-cols-2' value={value.type} onChange={(type) => change({ type })}/>

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()} className='flex flex-col gap-6'>
            <FormHeader title={`${page.name} settings`} description={<>
                <p>{page.route}</p>
                {!fields && <p>This page has its own screen in the code, so it doesn&apos;t use fields.</p>}
            </>}>
                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={handleUndo} onReset={handleReset}/>
                <Button type='submit' disabled={isPending}>{isPending ? 'Saving...' : 'Save'}</Button>
            </FormHeader>
            {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
            {fields ? (
                <Tabs value={tab} onValueChange={setTab} className='gap-6'>
                    <TabsList activateOnFocus>
                        <TabsTrigger value='fields'>Fields</TabsTrigger>
                        <TabsTrigger value='general'>General</TabsTrigger>
                    </TabsList>
                    {/* Both tabs stay mounted, so everything is saved together */}
                    <TabsContent value='fields' keepMounted>
                        <FieldsEditor fields={value.fields} onChange={(fields, typingIn) => change({ fields }, typingIn)} savedFields={saved.fields} errors={result?.fieldErrors}/>
                    </TabsContent>
                    <TabsContent value='general' keepMounted>{typeField}</TabsContent>
                </Tabs>
            ) : typeField}
        </form>
    )
}
