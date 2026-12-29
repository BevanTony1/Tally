'use client'
import { useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react"
import { flushSync } from "react-dom"
import Link from "next/link"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { RiAddLine, RiDeleteBinLine, RiDraggable, RiPencilLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from "@/components/ui/sidebar"
import { saveSidebarOrder, type SidebarOrder } from "@/app/actions/sidebar"
import { refreshLists } from "@/hooks/use-list"
import { pageIcons, toPageIconName } from "@/app/lib/page-icons"
import { cn } from "@/lib/utils"
import { useFormHistory } from "@/hooks/use-form-history"

type NavPage = { id: number, name: string, route: string, icon: string }
// Sections added while editing have a negative id until they are saved
type NavGroup = { id: number, section: string, pages: NavPage[] }

// While editing, sections and pages are one flat list: a page belongs to the closest section above it
type NavRow =
  | { key: string, type: 'section', id: number, name: string }
  | { key: string, type: 'page', id: number, name: string, page: NavPage }

function toRows(groups: NavGroup[]): NavRow[] {
  return groups.flatMap((group) => [
    { key: `section-${group.id}`, type: 'section' as const, id: group.id, name: group.section },
    ...group.pages.map((page) => ({ key: `page-${page.id}`, type: 'page' as const, id: page.id, name: page.name, page }))
  ])
}

function toGroups(rows: NavRow[]): NavGroup[] {
  const groups: NavGroup[] = []
  for (const row of rows) {
    if (row.type === 'section') groups.push({ id: row.id, section: row.name, pages: [] })
    else groups.at(-1)?.pages.push(row.page)
  }
  return groups
}

const isNewSection = (id: number) => id < 0
const getPageIds = (group: NavGroup) => group.pages.map((page) => page.id)
const toOriginalOrder = (groups: NavGroup[]) => groups.map((group) => ({ sectionId: group.id, name: group.section, pageIds: getPageIds(group) }))
const toOrder = (groups: NavGroup[]): SidebarOrder => groups.map((group) => (
  isNewSection(group.id)
    ? { newSection: group.section, pageIds: getPageIds(group) }
    : { sectionId: group.id, name: group.section, pageIds: getPageIds(group) }
))

function moveRow(groups: NavGroup[], activeKey: string, overKey: string): NavGroup[] {
  const rows = toRows(groups)
  const from = rows.findIndex((row) => row.key === activeKey)
  const to = rows.findIndex((row) => row.key === overKey)
  if (from === -1 || to === -1 || from === to) return groups

  if (rows[from].type === 'section') {
    // A section moves together with its pages
    const groupIndexAt = (index: number) => rows.slice(0, index + 1).filter((row) => row.type === 'section').length - 1
    return arrayMove(groups, groupIndexAt(from), groupIndexAt(to))
  }
  // The first row is always a section, so a page can't go above it
  return toGroups(arrayMove(rows, from, Math.max(to, 1)))
}

function PageIcon({ name }: { name: string }){
  const { Icon } = pageIcons[toPageIconName(name)]
  return <Icon/>
}

type EditableRowProps = {
  row: NavRow
  disabled: boolean
  isInvalid: boolean
  // Only used for sections
  onRename: (name: string) => void
  onRemove: () => void
}

function EditableRow({ row, disabled, isInvalid, onRename, onRemove }: EditableRowProps){
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: row.key, disabled })
  // The name when renaming started, or null when not renaming
  const [nameBefore, setNameBefore] = useState<string | null>(null)
  const renameButton = useRef<HTMLButtonElement>(null)
  const isRenaming = nameBefore !== null

  const stopRenaming = () => {
    // Without a name there would be nothing left to see
    if (nameBefore !== null && !row.name.trim()) onRename(nameBefore)
    setNameBefore(null)
  }

  const handleRenameKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return
    event.preventDefault()
    // Escape shouldn't also close the sidebar on mobile
    event.stopPropagation()
    if (event.key === 'Escape' && nameBefore !== null) onRename(nameBefore)
    // Leaving the input stops renaming
    renameButton.current?.focus()
  }

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 rounded-md bg-sidebar pr-2 text-sm [&_svg]:size-4 [&_svg]:shrink-0',
        row.type === 'section' ? 'mt-2 h-8 pr-0 text-xs font-medium text-sidebar-foreground/70' : 'h-9 pl-2',
        isDragging && 'relative z-10 bg-sidebar-accent shadow-md'
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="cursor-grab touch-none rounded-sm p-1 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring active:cursor-grabbing"
        {...attributes}
        {...listeners}
        aria-label={`Move ${row.name}`}
      >
        <RiDraggable/>
      </button>
      {row.type === 'page' ? (
        <>
          <PageIcon name={row.page.icon}/>
          <span className="truncate">{row.name}</span>
        </>
      ) : (
        <>
          {isRenaming ? (
            <Input
              autoFocus
              value={row.name}
              onChange={(event) => onRename(event.target.value)}
              onBlur={stopRenaming}
              onKeyDown={handleRenameKey}
              aria-label="Section name"
              aria-invalid={isInvalid}
              maxLength={255}
              disabled={disabled}
              className="h-7 px-2 text-xs md:text-xs"
            />
          ) : (
            <span className={cn('flex-1 truncate', isInvalid && 'text-destructive')}>{row.name}</span>
          )}
          <div className="flex shrink-0 items-center">
            <Button
              ref={renameButton}
              size="icon-xs"
              variant="ghost"
              // Keeps the focus in the input, so a click while renaming doesn't stop and start again
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => isRenaming ? stopRenaming() : setNameBefore(row.name)}
              disabled={disabled}
              aria-label={`Rename ${row.name}`}
              aria-pressed={isRenaming}
            >
              <RiPencilLine/>
            </Button>
            <Button size="icon-xs" variant="ghost" onClick={onRemove} disabled={disabled} aria-label={`Delete ${row.name}`}>
              <RiDeleteBinLine/>
            </Button>
          </div>
        </>
      )}
    </li>
  )
}

export default function SidebarNav({ groups, canEdit }: { groups: NavGroup[], canEdit: boolean }){
  const { state, isMobile, setOpenMobile } = useSidebar()
  const [isEditing, setIsEditing] = useState(false)
  // Goes up every time editing starts, so the draft starts over
  const [editCount, setEditCount] = useState(0)
  // The arrangement when editing started
  const [original, setOriginal] = useState(groups)
  // The arrangement being edited, and the name typed for a new section
  const { value: draft, isChanged, change } = useFormHistory({ saved: { groups: original, newSection: '' }, version: editCount })
  const [error, setError] = useState<string | null>(null)
  const [sectionError, setSectionError] = useState<string | null>(null)
  // Whether the input for a new section is open
  const [isAdding, setIsAdding] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const [isPending, startTransition] = useTransition()
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const startEditing = () => {
    setOriginal(groups)
    setEditCount((count) => count + 1)
    setIsEditing(true)
  }

  const stopEditing = () => {
    setIsEditing(false)
    setIsAdding(false)
    setError(null)
    setSectionError(null)
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    change({ groups: moveRow(draft.groups, String(active.id), String(over.id)) })
  }

  // Adds the typed section to the end of the draft. Returns the new groups, or null when the name is taken.
  const addSection = () => {
    const name = draft.newSection.trim()
    if (!name) return draft.groups
    if (draft.groups.some((group) => group.section.trim() === name)) {
      setSectionError('Section already exists')
      return null
    }
    const id = Math.min(0, ...draft.groups.map((group) => group.id)) - 1
    const added = [...draft.groups, { id, section: name, pages: [] }]
    change({ groups: added, newSection: '' })
    setSectionError(null)
    setIsAdding(false)
    return added
  }

  const closeAdding = () => {
    // The button has to be there before it can get the focus
    flushSync(() => setIsAdding(false))
    addButton.current?.focus()
  }

  const handleAddSection = (event: FormEvent) => {
    event.preventDefault()
    if (addSection()) closeAdding()
  }

  const handleAddKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    // Escape shouldn't also close the sidebar on mobile
    event.stopPropagation()
    if (draft.newSection) change({ newSection: '' })
    setSectionError(null)
    closeAdding()
  }

  const renameSection = (id: number, name: string) => {
    change({ groups: draft.groups.map((group) => group.id === id ? { ...group, section: name } : group) }, `section-${id}`)
    setError(null)
  }

  const removeSection = (id: number) => {
    const section = draft.groups.find((group) => group.id === id)
    // No page can be left without a section
    if (section && section.pages.length > 0) {
      setError(`Move the pages of "${section.section}" to another section first`)
      return
    }
    change({ groups: draft.groups.filter((group) => group.id !== id) })
    setError(null)
  }

  const isDuplicate = (name: string, groups: NavGroup[]) => groups.filter((group) => group.section.trim() === name.trim()).length > 1
  const isInvalidName = (name: string) => !name.trim() || isDuplicate(name, draft.groups)

  const handleSave = () => {
    // Includes a section that was typed but not added yet
    const edited = addSection()
    if (!edited) return
    if (edited.some((group) => !group.section.trim())) {
      setError('Section name is required')
      return
    }
    const duplicate = edited.find((group) => isDuplicate(group.section, edited))
    if (duplicate) {
      setError(`Section "${duplicate.section.trim()}" already exists`)
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await saveSidebarOrder(toOrder(edited), toOriginalOrder(original))
      // Section names show in the lists too
      if (result.success) void refreshLists()
      startTransition(() => {
        if (result.success) stopEditing()
        else setError(result.message)
      })
    })
  }

  // There is no room to drag rows while the sidebar is collapsed to icons
  if (isEditing && (isMobile || state === 'expanded')) {
    const rows = toRows(draft.groups)
    return (
      <SidebarGroup>
        <ButtonGroup aria-label="Sidebar actions">
          {/* Equally wide, with room for "Saving...". The fill of Save goes under its border, or it looks smaller than Cancel. */}
          <Button size="sm" className="h-7 w-18 bg-clip-border px-0 text-xs" onClick={handleSave} disabled={isPending || !isChanged}>{isPending ? 'Saving...' : 'Save'}</Button>
          <Button size="sm" variant="outline" className="h-7 w-18 px-0 text-xs" onClick={stopEditing} disabled={isPending}>Cancel</Button>
        </ButtonGroup>
        {error && <p className="pt-2 text-sm text-red-500">{error}</p>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={rows.map((row) => row.key)} strategy={verticalListSortingStrategy}>
            <ul className="flex flex-col">
              {rows.map((row) => (
                <EditableRow
                  key={row.key}
                  row={row}
                  disabled={isPending}
                  isInvalid={row.type === 'section' && isInvalidName(row.name)}
                  onRename={(name) => renameSection(row.id, name)}
                  onRemove={() => removeSection(row.id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
        {isAdding ? (
          <form onSubmit={handleAddSection} className="pt-3">
            <InputGroup className="h-7">
              <InputGroupInput
                autoFocus
                value={draft.newSection}
                onChange={(event) => {
                  change({ newSection: event.target.value }, 'newSection')
                  setSectionError(null)
                }}
                // A typed name stays, so it isn't lost and Save can include it
                onBlur={() => { if (!draft.newSection.trim()) setIsAdding(false) }}
                onKeyDown={handleAddKey}
                placeholder="New section"
                className="h-full px-2 text-xs md:text-xs"
                aria-label="New section"
                aria-invalid={Boolean(sectionError)}
                maxLength={255}
                disabled={isPending}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton type="submit" size="icon-xs" aria-label="Add section" disabled={isPending}>
                  <RiAddLine/>
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            {sectionError && <p className="pt-2 text-sm text-red-500">{sectionError}</p>}
          </form>
        ) : (
          <Button
            ref={addButton}
            size="xs"
            variant="ghost"
            className="mt-2 self-start text-sidebar-foreground/70"
            onClick={() => setIsAdding(true)}
            disabled={isPending}
          >
            <RiAddLine/> Add section
          </Button>
        )}
      </SidebarGroup>
    )
  }

  return (
    <>
      {groups.filter((group) => group.pages.length > 0).map((group) => (
        <SidebarGroup key={group.id}>
          <SidebarGroupLabel>{group.section}</SidebarGroupLabel>
          <SidebarMenu>
            {group.pages.map((page) => (
              <SidebarMenuItem key={page.id}>
                <SidebarMenuButton render={<Link href={page.route}/>} onClick={() => setOpenMobile(false)}>
                  <PageIcon name={page.icon}/> <span>{page.name}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
      {canEdit && (
        <SidebarGroup className="mt-auto group-data-[collapsible=icon]:hidden">
          <Button size="xs" variant="ghost" className="self-start text-sidebar-foreground/70" onClick={startEditing}>
            <RiPencilLine/> Edit sidebar
          </Button>
        </SidebarGroup>
      )}
    </>
  )
}
