'use client'
import { useActionState, useState } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import FormHeader from './FormHeader'
import FieldsEditor from './FieldsEditor'
import IconSelect from './IconSelect'
import PageTypeField from './PageTypeField'
import UndoResetButtons from './UndoResetButtons'
import { createPage } from '@/app/actions/pages'
import type { DraftField } from '@/app/lib/field-types'
import { defaultPageIcon, type PageIconName } from '@/app/lib/page-icons'
import { defaultPageType, toPageType, type PageType } from '@/app/lib/page-types'
import { useFormHistory } from '@/hooks/use-form-history'

type PageFormProps = {
    titles: { id: number, name: string }[]
}

type PageFormValues = {
    name: string
    route: string
    titleId: string | null
    icon: PageIconName
    type: PageType
    fields: DraftField[]
}

const emptyPage: PageFormValues = { name: '', route: '', titleId: null, icon: defaultPageIcon, type: defaultPageType, fields: [] }

export default function PageForm({ titles }: PageFormProps){

    const [data, action, isPending] = useActionState(createPage, null)
    const [tab, setTab] = useState('details')
    const { value, previous, isChanged, change, undo, reset } = useFormHistory<PageFormValues>({
        saved: emptyPage,
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs ? { ...emptyPage, name: data.inputs.name, route: data.inputs.route, type: toPageType(data.inputs.type) } : undefined
    })

    // When the server rejects the form, open the tab with the problem
    const [handledData, setHandledData] = useState(data)
    if(data !== handledData){
        setHandledData(data)
        if(data && !data.success){
            const { type: typeErrors, ...detailErrors } = data.errors ?? {}
            if(data.message || Object.keys(detailErrors).length > 0) setTab('details')
            else setTab(data.fieldErrors ? 'fields' : typeErrors ? 'type' : 'details')
        }
    }

    // Undo can change something on another tab, so show that tab
    const handleUndo = () => {
        if(previous) setTab(previous.fields !== value.fields ? 'fields' : previous.type !== value.type ? 'type' : 'details')
        undo()
    }
    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    // The browser can't point at an empty required field on a hidden tab, so show that tab first
    const showInvalidField = () => {
        if(tab !== 'details') flushSync(() => setTab('details'))
    }
    const items = titles.map((title) => ({ value: String(title.id), label: title.name }))

    if(titles.length === 0){
        return <p>Pages are grouped under titles. <Link href='/title' className='underline'>Create a title</Link> first.</p>
    }

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onReset={(event) => event.preventDefault()} onInvalidCapture={showInvalidField} className='flex flex-col gap-6'>
            <FormHeader title='New page'>
                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={handleUndo} onReset={handleReset}/>
                <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
            </FormHeader>
            {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
            <Tabs value={tab} onValueChange={setTab} className='gap-6'>
                <TabsList activateOnFocus>
                    <TabsTrigger value='details'>Details</TabsTrigger>
                    <TabsTrigger value='fields'>Fields</TabsTrigger>
                    <TabsTrigger value='type'>Type</TabsTrigger>
                </TabsList>
                {/* All tabs stay mounted, so everything is submitted together */}
                <TabsContent value='details' keepMounted>
                    <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                        <div className='grid content-start gap-2'>
                            <Label htmlFor='name'>Page Name</Label>
                            <Input
                              id='name'
                              name='name'
                              type='text'
                              placeholder='Name'
                              value={value.name}
                              onChange={(event) => change({ name: event.target.value }, 'name')}
                              required
                            />
                            {result?.errors?.name && <p className='text-red-500 text-sm'>{result.errors.name[0]}</p>}
                        </div>

                        <div className='grid content-start gap-2'>
                            <Label htmlFor='route'>Route</Label>
                            <Input
                              id='route'
                              name='route'
                              type='text'
                              placeholder='/dashboard'
                              value={value.route}
                              onChange={(event) => change({ route: event.target.value }, 'route')}
                              required
                            />
                            {result?.errors?.route && <p className='text-red-500 text-sm'>{result.errors.route[0]}</p>}
                        </div>

                        <div className='grid content-start gap-2'>
                            <Label htmlFor='titleId'>Title</Label>
                            <Select name='titleId' items={items} value={value.titleId} onValueChange={(titleId) => change({ titleId })} required>
                                <SelectTrigger id='titleId' className='w-full'>
                                    <SelectValue placeholder='Select a title'/>
                                </SelectTrigger>
                                <SelectContent>
                                    {items.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {result?.errors?.titleId && <p className='text-red-500 text-sm'>{result.errors.titleId[0]}</p>}
                        </div>

                        <div className='grid content-start gap-2'>
                            <Label htmlFor='icon'>Icon</Label>
                            <IconSelect id='icon' name='icon' value={value.icon} onValueChange={(icon) => change({ icon })} className='w-full'/>
                            {result?.errors?.icon && <p className='text-red-500 text-sm'>{result.errors.icon[0]}</p>}
                        </div>
                    </div>
                </TabsContent>
                <TabsContent value='fields' keepMounted>
                    <FieldsEditor fields={value.fields} onChange={(fields, typingIn) => change({ fields }, typingIn)} errors={result?.fieldErrors}/>
                </TabsContent>
                <TabsContent value='type' keepMounted>
                    <PageTypeField
                      className='gap-x-8 lg:grid-cols-2'
                      value={value.type}
                      onChange={(type) => change({ type })}
                      error={result?.errors?.type?.[0]}
                    />
                </TabsContent>
            </Tabs>
        </form>
    )
}
