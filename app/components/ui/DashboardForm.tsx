'use client'
import { useActionState, useId, useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, pointerWithin, useSensor, useSensors, type ClientRect, type CollisionDetection, type DragOverEvent, type DragStartEvent, type KeyboardCoordinateGetter } from '@dnd-kit/core'
import { arrayMove, SortableContext } from '@dnd-kit/sortable'
import { RiAddLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import DashboardPreview from './DashboardPreview'
import DashboardTile, { DashboardSpot, DraggedTile, PageIcon, SpotTarget, type Section } from './DashboardTile'
import FormHeader from './FormHeader'
import StopEditingButton from './StopEditingButton'
import UndoResetButtons from './UndoResetButtons'
import { saveDashboard } from '@/app/actions/dashboard'
import { sectionKey, type SectionSource } from '@/app/lib/dashboard-figures'
import { defaultSectionHeight, fitColumn, getEditArea, getEditGrid, inReadingOrder, maxDashboardColumns, placeSections, type FreeSpot, type SectionPlace } from '@/app/lib/dashboard-grid'
import { useFormHistory } from '@/hooks/use-form-history'
import { reducesMotion, slide } from '@/hooks/use-section-resize'
import { clearLists } from '@/hooks/use-list'

// What a section can show: the list of a page, or a figure that belongs to it
export type SectionChoice = SectionSource & { name: string, icon: string, canOpen: boolean, page: { id: number, name: string, route: string } }
type Dashboard = { columns: number, sections: Section[] }

const columnItems = Array.from({ length: maxDashboardColumns }, (_, index) => ({ value: index + 1, label: index === 0 ? '1 column' : `${index + 1} columns` }))

// Sections have different sizes, so they stay in place while one is dragged over them
const keepInPlace = () => null

type Corner = { left: number, top: number }
const getDistance = (a: Corner, b: Corner) => Math.hypot(a.left - b.left, a.top - b.top)

// What is under the pointer, because the center of a large section can be far from it. A keyboard has no pointer, and
// moves the corner of a section to the corner of another place.
const findDropTarget: CollisionDetection = (args) => {
    if(args.pointerCoordinates) return pointerWithin(args)
    return [...args.droppableRects]
        .map(([id, rect]) => ({ id, distance: getDistance(rect, args.collisionRect) }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 1).map(({ id }) => ({ id }))
}

// The closest place in the direction of the arrow key
const moveByKeyboard: KeyboardCoordinateGetter = (event, { context: { collisionRect: from, droppableRects } }) => {
    const isInDirection: Record<string, (rect: ClientRect) => boolean> = {
        ArrowLeft: (rect) => rect.left < from!.left - 1,
        ArrowRight: (rect) => rect.left > from!.left + 1,
        ArrowUp: (rect) => rect.top < from!.top - 1,
        ArrowDown: (rect) => rect.top > from!.top + 1
    }
    const isCandidate = isInDirection[event.code]
    if(!from || !isCandidate) return
    event.preventDefault()
    // A place next to it counts as close, also when it starts much higher
    const isSideways = event.code === 'ArrowLeft' || event.code === 'ArrowRight'
    const getGap = (rect: ClientRect) => getDistance({ left: rect.left, top: isSideways ? Math.min(Math.max(from.top, rect.top), rect.bottom) : rect.top }, from)
    const [closest] = [...droppableRects.values()].filter(isCandidate).sort((a, b) => getGap(a) - getGap(b))
    return closest && { x: closest.left, y: closest.top }
}

// On another section it takes its place. That one moves up when it was below in the same column, and down otherwise.
function moveSection(sections: Section[], columns: number, key: string, over: string | null){
    const { places, spots } = placeSections(sections, columns)
    const from = sections.findIndex((section) => sectionKey(section) === key)
    const target = sections.findIndex((section) => sectionKey(section) === over)
    const spot = spots.find((spot) => spotKey(spot) === over)
    if(from === -1 || target === from || (!spot && target === -1)) return sections

    const column = spot?.column ?? places[target].column
    const isBelow = !spot && from < target
        && places[from].column < places[target].column + places[target].width
        && places[target].column < places[from].column + places[from].width
    const before = spot?.before ?? (isBelow ? target + 1 : target)
    const moved = sections.map((section, index) => index === from ? fitColumn({ ...section, column }, columns) : section)
    return arrayMove(moved, from, before > from ? before - 1 : before)
}

const spotKey = ({ column, before }: FreeSpot) => `spot ${column} ${before}`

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
    const [resizing, setResizing] = useState<{ key: string, size: Partial<SectionPlace> } | null>(null)

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: moveByKeyboard })
    )

    // The section being dragged, and the place it would take. It keeps the last one while it is between two places.
    const [dragging, setDragging] = useState<{ key: string, over: string | null } | null>(null)
    // For who prefers reduced motion. Not part of dragging, because it also counts for what happens after the drop.
    const [isStill, setIsStill] = useState(false)
    const handleDragStart = ({ active }: DragStartEvent) => {
        setIsStill(reducesMotion())
        setDragging({ key: String(active.id), over: null })
    }
    const handleDragOver = ({ over }: DragOverEvent) => {
        if(over) setDragging((current) => current && { ...current, over: String(over.id) })
    }
    const handleDragEnd = () => {
        setDragging(null)
        if(!dragging) return
        const next = inReadingOrder(moveSection(sections, columns, dragging.key, dragging.over), columns)
        if(JSON.stringify(next) !== JSON.stringify(inReadingOrder(sections, columns))) change({ sections: next })
    }

    const resizeSection = (key: string, size: Partial<SectionPlace>) => sections.map((section) => {
        if(sectionKey(section) !== key) return section
        const resized = { ...section, ...size }
        return size.width === undefined ? resized : fitColumn(resized, columns)
    })

    // How it will be when the section that is being resized or dragged is let go, so the others make room already
    const shownSections = resizing ? resizeSection(resizing.key, resizing.size)
        : dragging ? moveSection(sections, columns, dragging.key, dragging.over) : sections
    const { places, spots } = placeSections(shownSections, columns)
    const areas = new Map(shownSections.map((section, index) => [sectionKey(section), getEditArea(places[index])]))
    // What can be dropped on stays where it was, or the places would move away from under the pointer
    const { spots: targets, shortestColumn } = placeSections(sections, columns)
    const draggedSection = sections.find((section) => sectionKey(section) === dragging?.key)
    const draggedChoice = choices.find((choice) => sectionKey(choice) === dragging?.key)

    const usedKeys = new Set(sections.map(sectionKey))
    const unused = choices.filter((choice) => !usedKeys.has(sectionKey(choice)))
    const unusedGroups = [
        { label: 'Lists', choices: unused.filter((choice) => choice.figure === '') },
        { label: 'Figures', choices: unused.filter((choice) => choice.figure !== '') }
    ].filter((group) => group.choices.length > 0)

    return(
        <form action={action} onSubmit={clearLists} onReset={(event) => event.preventDefault()} className='flex flex-col gap-6'>
            <FormHeader title='Edit dashboard' description='Everyone sees the same sections, in these columns.' isUpdated={isChanged}>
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
                    <span className='text-sm text-muted-foreground'>The dashboard shows fewer on smaller screens.</span>
                </div>
                <TabsContent value='edit' className='flex flex-col gap-6'>
                    {sections.length === 0
                        ? <Card className='p-8 text-center text-muted-foreground'>No sections. Add one to show a list or a figure on the dashboard.</Card>
                        : (
                            <DndContext id={dndId} sensors={sensors} collisionDetection={findDropTarget} onDragStart={handleDragStart} onDragOver={handleDragOver} onDragEnd={handleDragEnd} onDragCancel={() => setDragging(null)}>
                                <SortableContext items={sections.map(sectionKey)} strategy={keepInPlace}>
                                    {/* The space around it keeps the borders from being cut off */}
                                    <div className='-m-1 overflow-x-auto p-1'>
                                        <ul {...getEditGrid(columns)}>
                                            {/* Before the sections, so those slide over them */}
                                            {spots.map((spot) => <DashboardSpot key={spotKey(spot)} spot={spot}/>)}
                                            {targets.map((spot) => <SpotTarget key={`target ${spotKey(spot)}`} id={spotKey(spot)} spot={spot}/>)}
                                            {sections.map((section) => {
                                                const key = sectionKey(section)
                                                const choice = choices.find((choice) => sectionKey(choice) === key)
                                                return choice && (
                                                    <DashboardTile
                                                      key={key}
                                                      section={section}
                                                      area={areas.get(key)!}
                                                      choice={choice}
                                                      columns={columns}
                                                      disabled={isPending}
                                                      onTitleChange={(title) => change({ sections: sections.map((other) => other === section ? { ...other, title } : other) }, `title-${key}`)}
                                                      onPreview={(size) => setResizing(size && { key, size })}
                                                      onResize={(size) => change({ sections: inReadingOrder(resizeSection(key, size), columns) })}
                                                      onRemove={() => change({ sections: sections.filter((other) => sectionKey(other) !== key) })}
                                                    />
                                                )
                                            })}
                                        </ul>
                                    </div>
                                </SortableContext>
                                {/* What follows the pointer. It slides to its place when it is let go. */}
                                <DragOverlay dropAnimation={isStill ? null : slide} transition={isStill ? 'none' : undefined}>
                                    {draggedSection && draggedChoice && <DraggedTile section={draggedSection} choice={draggedChoice}/>}
                                </DragOverlay>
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
                                            <DropdownMenuItem key={sectionKey({ pageId, figure })} onClick={() => change({ sections: inReadingOrder([...sections, { pageId, figure, title: '', column: shortestColumn, width: 1, height: defaultSectionHeight }], columns) })}>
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
