'use client'
import { useState, useTransition } from "react"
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
import { RiDraggable, RiPencilLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from "@/components/ui/sidebar"
import { saveSidebarOrder } from "@/app/actions/sidebar"
import { pageIcons, toPageIconName } from "@/app/lib/page-icons"
import { cn } from "@/lib/utils"

type NavPage = { id: number, name: string, route: string, icon: string }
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

const toOrder = (groups: NavGroup[]) => groups.map((group) => ({ sectionId: group.id, pageIds: group.pages.map((page) => page.id) }))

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

function EditableRow({ row, disabled }: { row: NavRow, disabled: boolean }){
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: row.key, disabled })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex h-8 items-center gap-2 rounded-md bg-sidebar pr-2 text-sm [&_svg]:size-4 [&_svg]:shrink-0',
        row.type === 'section' ? 'mt-2 text-xs font-medium text-sidebar-foreground/70' : 'pl-2',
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
      {row.type === 'page' && <PageIcon name={row.page.icon}/>}
      <span className="truncate">{row.name}</span>
    </li>
  )
}

export default function SidebarNav({ groups, canEdit }: { groups: NavGroup[], canEdit: boolean }){
  const { state, isMobile, setOpenMobile } = useSidebar()
  // The arrangement being edited, or null when not editing
  const [draft, setDraft] = useState<NavGroup[] | null>(null)
  // The arrangement when editing started
  const [original, setOriginal] = useState(groups)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const startEditing = () => {
    setOriginal(groups)
    setDraft(groups)
  }

  const stopEditing = () => {
    setDraft(null)
    setError(null)
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    setDraft((current) => current && moveRow(current, String(active.id), String(over.id)))
  }

  const handleSave = () => {
    if (!draft) return
    startTransition(async () => {
      const result = await saveSidebarOrder(toOrder(draft), toOrder(original))
      startTransition(() => {
        if (result.success) stopEditing()
        else setError(result.message)
      })
    })
  }

  // There is no room to drag rows while the sidebar is collapsed to icons
  if (draft && (isMobile || state === 'expanded')) {
    const rows = toRows(draft)
    return (
      <SidebarGroup>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={handleSave} disabled={isPending}>{isPending ? 'Saving...' : 'Save'}</Button>
          <Button size="sm" variant="outline" onClick={stopEditing} disabled={isPending}>Cancel</Button>
        </div>
        {error && <p className="pt-2 text-sm text-red-500">{error}</p>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={rows.map((row) => row.key)} strategy={verticalListSortingStrategy}>
            <ul className="flex flex-col">
              {rows.map((row) => <EditableRow key={row.key} row={row} disabled={isPending}/>)}
            </ul>
          </SortableContext>
        </DndContext>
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
      {canEdit && groups.length > 0 && (
        <SidebarGroup className="mt-auto group-data-[collapsible=icon]:hidden">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={startEditing} className="text-sidebar-foreground/70">
                <RiPencilLine/> <span>Edit sidebar</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      )}
    </>
  )
}
