'use client'
import { useActionState, useState } from 'react'
import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import DeleteDialog from './DeleteDialog'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import TableEmptyRow from './TableEmptyRow'
import UndoResetButtons from './UndoResetButtons'
import { deleteRole, type RoleFormState } from '@/app/actions/roles'
import { hasActionSetting, hasActionSettings, hasRecordSetting, recordScopeNames, recordScopes, viewAccess, type PageAction } from '@/app/lib/page-access'
import type { RolePage } from '@/app/lib/roles'
import { useFormHistory } from '@/hooks/use-form-history'
import { clearLists } from '@/hooks/use-list'

type Page = { id: number, name: string, route: string, section: string }

const scopeItems = recordScopeNames.map((name) => ({ value: name, label: recordScopes[name].label }))

const actions: { key: PageAction, label: string }[] = [
    { key: 'canCreate', label: 'Create' },
    { key: 'canEdit', label: 'Edit' },
    { key: 'canDelete', label: 'Delete' },
    { key: 'canApprove', label: 'Approve' }
]

type PageRowProps = {
    page: Page
    rolePage: RolePage
    onChange: (changes: Partial<RolePage>) => void
    onRemove: () => void
}

function PageRow({ page, rolePage, onChange, onRemove }: PageRowProps){
    return(
        <TableRow>
            <TableCell>
                <div className='font-medium'>{page.name}</div>
                <div className='text-muted-foreground'>{page.section}</div>
            </TableCell>
            <TableCell>
                {hasRecordSetting(page.route)
                    ? (
                        <Select items={scopeItems} value={rolePage.records} onValueChange={(records) => records && onChange({ records })}>
                            <SelectTrigger className='w-40' aria-label={`Records of ${page.name}`}>
                                <SelectValue/>
                            </SelectTrigger>
                            <SelectContent>
                                {scopeItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    )
                    : <span className='text-muted-foreground'>{page.route === '/todo' ? recordScopes.own.label : recordScopes.all.label}</span>}
            </TableCell>
            {hasActionSettings(page.route)
                ? actions.map(({ key, label }) => (
                    <TableCell key={key}>
                        {hasActionSetting(page.route, key)
                            ? <Checkbox checked={rolePage[key]} onCheckedChange={(checked) => onChange({ [key]: checked })} aria-label={`${label} on ${page.name}`}/>
                            : <span className='text-muted-foreground'>-</span>}
                    </TableCell>
                ))
                : <TableCell colSpan={actions.length} className='text-muted-foreground'>Everything</TableCell>}
            <TableCell>
                <Button size='sm' variant='ghost' onClick={onRemove} aria-label={`Remove ${page.name}`}><RiCloseLine/></Button>
            </TableCell>
        </TableRow>
    )
}

type RoleFormProps = {
    // Bound in the Server Component that renders this. Binding it here makes the form hang without JavaScript.
    action: (prevState: RoleFormState, formData: FormData) => Promise<RoleFormState>
    // Every page that can be added
    pages: Page[]
    // The saved role, or nothing when creating one
    role?: { id: number, name: string, pages: RolePage[], userCount: number, isForSignUps: boolean }
}

export default function RoleForm({ action: saveAction, pages, role }: RoleFormProps){
    const [data, action, isPending] = useActionState(saveAction, null)
    // Always in the order of pages, so removing a page and adding it again isn't a change
    const inOrder = (rolePages: RolePage[]) => pages.flatMap((page) => rolePages.filter((rolePage) => rolePage.pageId === page.id))
    const saved = { name: role?.name ?? '', pages: inOrder(role?.pages ?? []) }
    const { value, previous, isChanged, change, undo, reset } = useFormHistory({
        saved,
        // Without JavaScript the page reloads, so what was typed comes back from the server
        initial: data?.inputs && { name: data.inputs.name, pages: data.inputs.pages ?? saved.pages }
    })

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    const availablePages = pages.filter((page) => !value.pages.some((rolePage) => rolePage.pageId === page.id))
    const addPage = (pageId: number) => change({ pages: inOrder([...value.pages, { pageId, ...viewAccess }]) })
    const changePage = (pageId: number, changes: Partial<RolePage>) => change({ pages: value.pages.map((page) => page.pageId === pageId ? { ...page, ...changes } : page) })
    const removePage = (pageId: number) => change({ pages: value.pages.filter((page) => page.pageId !== pageId) })

    const usersText = role && (role.userCount === 1 ? '1 user has this role.' : `${role.userCount} users have this role.`)

    // The values live in state, so skip the reset React does after a form is submitted
    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()}>
            <input type='hidden' name='pages' value={JSON.stringify(value.pages)}/>
            <FormCard>
                <FormHeader
                  title={role ? `Role #${role.id}` : value.name.trim() || 'New role'}
                  description={role && `${usersText}${role.isForSignUps ? ' People who sign up get it, so it can\'t be deleted.' : role.userCount > 0 ? ' Give them another one to delete it.' : ''}`}
                  isUpdated={Boolean(role) && isChanged}
                >
                    <ButtonGroup aria-label='Role actions'>
                        {role && (
                            <>
                                {!role.isForSignUps && (
                                    <DeleteDialog
                                      title='Delete this role?'
                                      description={<><span className='font-medium text-foreground'>{role.name}</span> will be deleted. This can&apos;t be undone.</>}
                                      disabled={isPending || role.userCount > 0}
                                      onDelete={() => deleteRole(role.id)}
                                    />
                                )}
                                <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                            </>
                        )}
                        {/* A saved role can only be saved again once something changed */}
                        <Button type='submit' disabled={isPending || (Boolean(role) && !isChanged)}>{role ? (isPending ? 'Saving...' : 'Save') : (isPending ? 'Submitting...' : 'Submit')}</Button>
                    </ButtonGroup>
                </FormHeader>
                {result?.message && <p className='text-red-500 text-sm'>{result.message}</p>}
                <div className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
                    <div className='grid content-start gap-2'>
                        <Label htmlFor='role-name'>Name</Label>
                        <Input
                          id='role-name'
                          name='name'
                          type='text'
                          placeholder='Warehouse staff'
                          value={value.name}
                          onChange={(event) => change({ name: event.target.value }, 'name')}
                          autoComplete='off'
                          maxLength={255}
                          required
                        />
                        {result?.errors?.name && <p className='text-red-500 text-sm'>{result.errors.name}</p>}
                    </div>
                </div>
                <div className='grid gap-3'>
                    <div className='flex flex-wrap items-center justify-between gap-4'>
                        <div className='grid gap-1'>
                            <h2 className='text-sm font-medium'>Pages</h2>
                            <p className='text-sm text-muted-foreground'>This role can only open the pages below, plus the dashboard and their profile.</p>
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger render={<Button variant='outline' disabled={availablePages.length === 0}/>}><RiAddLine/> Add page</DropdownMenuTrigger>
                            <DropdownMenuContent align='end' className='w-56'>
                                {availablePages.map((page) => (
                                    <DropdownMenuItem key={page.id} onClick={() => addPage(page.id)}>
                                        {page.name}<span className='ml-auto pl-4 text-muted-foreground'>{page.section}</span>
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Page</TableHead>
                                <TableHead className='w-48'>Records</TableHead>
                                {actions.map(({ key, label }) => <TableHead key={key} className='w-20'>{label}</TableHead>)}
                                <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {value.pages.map((rolePage) => {
                                const page = pages.find((page) => page.id === rolePage.pageId)
                                return page && <PageRow key={page.id} page={page} rolePage={rolePage} onChange={(changes) => changePage(page.id, changes)} onRemove={() => removePage(page.id)}/>
                            })}
                            {value.pages.length === 0 && <TableEmptyRow colSpan={actions.length + 3}>No pages yet.</TableEmptyRow>}
                        </TableBody>
                    </Table>
                </div>
            </FormCard>
        </form>
    )
}
