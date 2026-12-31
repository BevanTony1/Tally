'use client'
import { useActionState, useId, useState } from 'react'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, pointerWithin, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { RiAddLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import DashboardPreview from './DashboardPreview'
import DashboardTile, { PageIcon, type Section } from './DashboardTile'
import FormHeader from './FormHeader'
import StopEditingButton from './StopEditingButton'
import UndoResetButtons from './UndoResetButtons'
import { saveDashboard } from '@/app/actions/dashboard'
import { sectionKey, type SectionSource } from '@/app/lib/dashboard-figures'
import { defaultSectionHeight, gridClass, maxDashboardColumns } from '@/app/lib/dashboard-grid'
import { useFormHistory } from '@/hooks/use-form-history'
import type { SectionSize } from '@/hooks/use-section-resize'
import { clearLists } from '@/hooks/use-list'

// What a section can show: the list of a page, or a figure that belongs to it
export type SectionChoice = SectionSource & { name: string, icon: string, canOpen: boolean, page: { id: number, name: string, route: string } }
type Dashboard = { columns: number, sections: Section[] }

const columnItems = Array.from({ length: maxDashboardColumns }, (_, index) => ({ value: index + 1, label: index === 0 ? '1 column' : `${index + 1} columns` }))

// Sections have different sizes, so they stay in place while one is dragged over them
const keepInPlace = () => null

// The section under the pointer, because the center of a wide section can be far from it. A keyboard has no pointer.
const findDropTarget: CollisionDetection = (args) => args.pointerCoordinates ? pointerWithin(args) : closestCenter(args)

type DashboardFormProps = {
    // The saved dashboard, with its sections in order
    dashboard: Dashboard
    // Everything a section can show
    choices: SectionChoice[]
}

export default function DashboardForm({ dashboard: saved, choices }: DashboardFormProps){
    const dndId = useId()
    const columnsId = useId()
    // Goes up when changes are discarded, because the form can still be there when the user comes back
    const [discardCount, setDiscardCount] = useState(0)
    const { value: { columns, sections }, previous, isChanged, change, undo, reset } = useFormHistory({
        saved,
        // Starts over once something was saved, here or by someone else
        version: `${discardCount} ${JSON.stringify(saved)}`
    })
    const [data, action, isPending] = useActionState(() => saveDashboard({ columns, sections }, saved), null)

    // The errors are about what was submitted, so they go too
    const [dismissedData, setDismissedData] = useState<typeof data>(null)
    const result = data === dismissedData ? null : data
    const handleReset = () => {
        reset()
        setDismissedData(data)
    }

    const handleDiscard = () => {
        setDiscardCount((count) => count + 1)
        setDismissedData(data)
    }

    // The section being resized, with the size to make room for
    const [resizing, setResizing] = useState<{ key: string, size: Partial<SectionSize> } | null>(null)

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    )
    const handleDragEnd = ({ active, over }: DragEndEvent) => {
        const from = sections.findIndex((section) => sectionKey(section) === active.id)
        const to = sections.findIndex((section) => sectionKey(section) === over?.id)
        if(from === -1 || to === -1 || from === to) return
        change({ sections: arrayMove(sections, from, to) })
    }

    const changeSection = (key: string, changes: Partial<Section>, typingIn?: string) => {
        change({ sections: sections.map((section) => sectionKey(section) === key ? { ...section, ...changes } : section) }, typingIn)
    }

    const usedKeys = new Set(sections.map(sectionKey))
    const unused = choices.filter((choice) => !usedKeys.has(sectionKey(choice)))
    const unusedGroups = [
        { label: 'Lists', choices: unused.filter((choice) => choice.figure === '') },
        { label: 'Figures', choices: unused.filter((choice) => choice.figure !== '') }
    ].filter((group) => group.choices.length > 0)

    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()} className='flex flex-col gap-6'>
            <FormHeader title='Edit dashboard' description='Everyone sees the same sections, in this order.' isUpdated={isChanged}>
                <ButtonGroup aria-label='Dashboard changes'>
                    <StopEditingButton href='/dashboard' isChanged={isChanged} disabled={isPending} onDiscard={handleDiscard}/>
                    <UndoResetButtons canUndo={Boolean(previous) && !isPending} canReset={isChanged && !isPending} onUndo={undo} onReset={handleReset}/>
                    <Button type='submit' disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
                </ButtonGroup>
            </FormHeader>
            {result?.message && <p role='status' className='text-red-500 text-sm'>{result.message}</p>}
            <Tabs defaultValue='edit' className='gap-6'>
                <div className='flex flex-wrap items-center gap-3'>
                    <TabsList>
                        <TabsTrigger value='edit'>Edit</TabsTrigger>
                        <TabsTrigger value='preview'>Preview</TabsTrigger>
                    </TabsList>
                    <Label htmlFor={columnsId}>Columns</Label>
                    <Select items={columnItems} value={columns} onValueChange={(next) => next !== null && change({ columns: next })} disabled={isPending}>
                        <SelectTrigger id={columnsId} className='w-36'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            {columnItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <span className='text-sm text-muted-foreground'>Smaller screens show fewer.</span>
                </div>
                <TabsContent value='edit' className='flex flex-col gap-6'>
                    {sections.length === 0
                        ? <Card className='p-8 text-center text-muted-foreground'>No sections. Add one to show a list or a figure on the dashboard.</Card>
                        : (
                            <DndContext id={dndId} sensors={sensors} collisionDetection={findDropTarget} onDragEnd={handleDragEnd}>
                                <SortableContext items={sections.map(sectionKey)} strategy={keepInPlace}>
                                    <div className='@container'>
                                        <ul className={gridClass(columns)}>
                                            {sections.map((section) => {
                                                const key = sectionKey(section)
                                                const choice = choices.find((choice) => sectionKey(choice) === key)
                                                return choice && (
                                                    <DashboardTile
                                                      key={key}
                                                      section={section}
                                                      preview={resizing?.key === key ? resizing.size : null}
                                                      choice={choice}
                                                      columns={columns}
                                                      disabled={isPending}
                                                      onTitleChange={(title) => changeSection(key, { title }, `title-${key}`)}
                                                      onPreview={(size) => setResizing(size && { key, size })}
                                                      onResize={(size) => changeSection(key, size)}
                                                      onRemove={() => change({ sections: sections.filter((other) => sectionKey(other) !== key) })}
                                                    />
                                                )
                                            })}
                                        </ul>
                                    </div>
                                </SortableContext>
                            </DndContext>
                        )}
                    <div className='flex flex-wrap items-center gap-3'>
                        <DropdownMenu>
                            <DropdownMenuTrigger render={<Button variant='outline' disabled={isPending || unused.length === 0}/>}>
                                <RiAddLine/> Add section
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className='w-auto max-w-72'>
                                {unusedGroups.map((group) => (
                                    <DropdownMenuGroup key={group.label}>
                                        <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                                        {group.choices.map(({ pageId, figure, name, icon }) => (
                                            <DropdownMenuItem key={sectionKey({ pageId, figure })} onClick={() => change({ sections: [...sections, { pageId, figure, title: '', width: 1, height: defaultSectionHeight }] })}>
                                                <PageIcon name={icon}/> <span className='truncate'>{name}</span>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuGroup>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        {unused.length === 0 && <span className='text-sm text-muted-foreground'>{choices.length === 0 ? 'There is nothing to show yet.' : 'Everything is on the dashboard.'}</span>}
                    </div>
                </TabsContent>
                <TabsContent value='preview'>
                    <DashboardPreview columns={columns} sections={sections} choices={choices}/>
                </TabsContent>
            </Tabs>
        </form>
    )
}
