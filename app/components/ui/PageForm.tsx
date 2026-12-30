'use client'
import { useActionState, useState } from 'react'
import { flushSync } from 'react-dom'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import IconSelect from './IconSelect'
import PageTypeField from './PageTypeField'
import { createPage } from '@/app/actions/pages'
import { defaultPageIcon, type PageIconName } from '@/app/lib/page-icons'
import { isBuiltInRoute } from '@/app/lib/page-routes'
import { defaultPageType, toPageType, type PageType } from '@/app/lib/page-types'
import { clearLists } from '@/hooks/use-list'

type PageFormProps = {
    sections: { id: number, name: string }[]
}

type PageFormValues = {
    name: string
    route: string
    sectionId: string | null
    icon: PageIconName
    type: PageType
    description: string
}

const emptyPage: PageFormValues = { name: '', route: '', sectionId: null, icon: defaultPageIcon, type: defaultPageType, description: '' }

export default function PageForm({ sections }: PageFormProps){

    const [data, action, isPending] = useActionState(createPage, null)
    const [tab, setTab] = useState('details')
    // Without JavaScript the page reloads, so what was typed comes back from the server
    const [value, setValue] = useState<PageFormValues>(data?.inputs
        ? { ...emptyPage, name: data.inputs.name, route: data.inputs.route, type: toPageType(data.inputs.type), description: data.inputs.description }
        : emptyPage)
    const change = (changes: Partial<PageFormValues>) => setValue((value) => ({ ...value, ...changes }))

    // When the server rejects the form, open the tab with the problem
    const [handledData, setHandledData] = useState(data)
    if(data !== handledData){
        setHandledData(data)
        if(data && !data.success){
            const { type: typeErrors, ...detailErrors } = data.errors ?? {}
            if(data.message || Object.keys(detailErrors).length > 0) setTab('details')
            else setTab(typeErrors ? 'type' : 'details')
        }
    }

    // The browser can't point at an empty required field on a hidden tab, so show that tab first
    const showInvalidField = () => {
        if(tab !== 'details') flushSync(() => setTab('details'))
    }
    const items = sections.map((section) => ({ value: String(section.id), label: section.name }))

    if(sections.length === 0){
        return <p>Pages are grouped into sections. Add a section with Edit sidebar first.</p>
    }

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()} onInvalidCapture={showInvalidField}>
            <FormCard>
                <FormHeader title={value.name.trim() || 'New page'}>
                    <Button type='submit' disabled={isPending}>{isPending ? 'Submitting...' : 'Submit'}</Button>
                </FormHeader>
                {data?.message && <p className='text-red-500 text-sm'>{data.message}</p>}
                <Tabs value={tab} onValueChange={setTab} className='gap-6'>
                    <TabsList activateOnFocus>
                        <TabsTrigger value='details'>Details</TabsTrigger>
                        <TabsTrigger value='type'>Type</TabsTrigger>
                    </TabsList>
                    {/* Both tabs stay mounted, so everything is submitted together */}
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
                                  onChange={(event) => change({ name: event.target.value })}
                                  required
                                />
                                {data?.errors?.name && <p className='text-red-500 text-sm'>{data.errors.name[0]}</p>}
                            </div>

                            <div className='grid content-start gap-2'>
                                <Label htmlFor='route'>Route</Label>
                                <Input
                                  id='route'
                                  name='route'
                                  type='text'
                                  placeholder='/dashboard'
                                  value={value.route}
                                  onChange={(event) => change({ route: event.target.value })}
                                  required
                                />
                                {data?.errors?.route && <p className='text-red-500 text-sm'>{data.errors.route[0]}</p>}
                            </div>

                            <div className='grid content-start gap-2'>
                                <Label htmlFor='sectionId'>Section</Label>
                                <Select name='sectionId' items={items} value={value.sectionId} onValueChange={(sectionId) => change({ sectionId })} required>
                                    <SelectTrigger id='sectionId' className='w-full'>
                                        <SelectValue placeholder='Select a section'/>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {items.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {data?.errors?.sectionId && <p className='text-red-500 text-sm'>{data.errors.sectionId[0]}</p>}
                            </div>

                            <div className='grid content-start gap-2'>
                                <Label htmlFor='icon'>Icon</Label>
                                <IconSelect id='icon' name='icon' value={value.icon} onValueChange={(icon) => change({ icon })} className='w-full'/>
                                {data?.errors?.icon && <p className='text-red-500 text-sm'>{data.errors.icon[0]}</p>}
                            </div>

                            {/* The app explains its own pages */}
                            {!isBuiltInRoute(value.route.trim()) && (
                                <div className='grid content-start gap-2 lg:col-span-2'>
                                    <Label htmlFor='description'>What is this page for? (optional)</Label>
                                    <Textarea id='description' name='description' placeholder='Shown in the Knowledge base to everyone who can open this page' value={value.description} onChange={(event) => change({ description: event.target.value })} maxLength={2000} rows={3}/>
                                    {data?.errors?.description && <p className='text-red-500 text-sm'>{data.errors.description[0]}</p>}
                                </div>
                            )}
                        </div>
                    </TabsContent>
                    <TabsContent value='type' keepMounted>
                        <PageTypeField
                          className='gap-x-8 lg:grid-cols-2'
                          value={value.type}
                          onChange={(type) => change({ type })}
                          error={data?.errors?.type?.[0]}
                        />
                    </TabsContent>
                </Tabs>
            </FormCard>
        </form>
    )
}
