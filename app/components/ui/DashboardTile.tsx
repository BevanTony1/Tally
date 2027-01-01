'use client'
import { useCallback, useLayoutEffect, useRef, type ComponentProps, type CSSProperties, type KeyboardEvent } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { RiDeleteBinLine, RiDraggable } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { sectionKey, type SectionSource } from '@/app/lib/dashboard-figures'
import { getSpotArea, maxSectionHeight, type FreeSpot, type SectionPlace } from '@/app/lib/dashboard-grid'
import { pageIcons, toPageIconName } from '@/app/lib/page-icons'
import { reducesMotion, slide, useSectionResize } from '@/hooks/use-section-resize'
import { cn } from '@/lib/utils'

export type Section = SectionSource & { title: string } & SectionPlace

export function PageIcon({ name }: { name: string }){
    const { Icon } = pageIcons[toPageIconName(name)]
    return <Icon className='size-4 shrink-0'/>
}

// Slides an item to its new place when the grid around it changes. It moves by itself while isMoving.
function useSlide(isMoving: boolean){
    const itemRef = useRef<HTMLLIElement>(null)
    const slideRef = useRef<Animation>(null)
    const lastRef = useRef<{ left: number, top: number, gridWidth: number, isMoving: boolean } | null>(null)

    useLayoutEffect(() => {
        const item = itemRef.current
        const grid = item?.parentElement
        if(!item || !grid) return
        const last = lastRef.current
        const next = { left: item.offsetLeft - grid.offsetLeft, top: item.offsetTop - grid.offsetTop, gridWidth: grid.clientWidth, isMoving }
        lastRef.current = next
        // Not when the window was resized
        if(!last || last.isMoving || isMoving || last.gridWidth !== next.gridWidth || reducesMotion()) return
        if(last.left === next.left && last.top === next.top) return
        // From where it is now, because it can still be on its way to the last place
        const { e: x, f: y } = new DOMMatrix(getComputedStyle(item).transform)
        slideRef.current?.cancel()
        slideRef.current = item.animate([{ transform: `translate(${last.left - next.left + x}px, ${last.top - next.top + y}px)` }, { transform: 'none' }], slide)
    })

    return itemRef
}

const handleClass = 'absolute z-10 touch-none items-center justify-center outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring'

type DashboardTileProps = {
    section: Section
    // Its place in the grid, from getSectionAreas
    area: { className: string, style: CSSProperties }
    // The page or figure it shows
    choice: { name: string, icon: string }
    columns: number
    disabled: boolean
    onTitleChange: (title: string) => void
    onPreview: (size: Partial<SectionPlace> | null) => void
    onResize: (size: Partial<SectionPlace>) => void
    onRemove: () => void
}

type SpotProps = { spot: FreeSpot, columns: number }

// An empty place in a column
export function DashboardSpot({ spot, columns }: SpotProps){
    const { className, style } = getSpotArea(spot, columns)
    return <li aria-hidden style={style} className={cn('rounded-2xl border-2 border-dashed', className)}/>
}

// What makes an empty place something to drop a section in
export function SpotTarget({ id, spot, columns }: SpotProps & { id: string }){
    const { setNodeRef } = useDroppable({ id })
    const { className, style } = getSpotArea(spot, columns)
    return <li ref={setNodeRef} aria-hidden style={style} className={cn('invisible', className)}/>
}

const cardClass = 'relative flex size-full flex-col gap-2 rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/10'

type TileContentProps = {
    section: Section
    choice: { name: string, icon: string }
    disabled?: boolean
    handleProps?: ComponentProps<typeof Button>
    onTitleChange?: (title: string) => void
    onRemove?: () => void
}

function TileContent({ section, choice, disabled, handleProps, onTitleChange, onRemove }: TileContentProps){
    return(
        <>
            <div className='flex min-w-0 items-center gap-2 text-sm'>
                <Button size='icon-sm' variant='ghost' className='cursor-grab touch-none active:cursor-grabbing' {...handleProps} aria-label={`Move ${choice.name}`}>
                    <RiDraggable/>
                </Button>
                <PageIcon name={choice.icon}/>
                <span className='min-w-0 flex-1 truncate'>{choice.name}</span>
                <Button size='icon-sm' variant='ghost' onClick={onRemove} disabled={disabled} aria-label={`Remove ${choice.name}`}>
                    <RiDeleteBinLine/>
                </Button>
            </div>
            <Input
              type='text'
              aria-label={`Title for ${choice.name}`}
              placeholder={choice.name}
              value={section.title}
              onChange={(event) => onTitleChange?.(event.target.value)}
              maxLength={255}
              readOnly={disabled}
            />
        </>
    )
}

// The copy of a section that follows the pointer
export function DraggedTile({ section, choice }: Pick<TileContentProps, 'section' | 'choice'>){
    return <div inert className={cn(cardClass, 'shadow-lg')}><TileContent section={section} choice={choice}/></div>
}

// A section while editing, as large as it will be on the dashboard
export default function DashboardTile({ section, area, choice, columns, disabled, onTitleChange, onPreview, onResize, onRemove }: DashboardTileProps){
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({ id: sectionKey(section), disabled })
    const { isResizing, getHandleProps } = useSectionResize({ maxHeight: maxSectionHeight, disabled, onPreview, onResize })
    const itemRef = useSlide(isResizing)
    const setItemRef = useCallback((node: HTMLLIElement | null) => {
        itemRef.current = node
        setNodeRef(node)
    }, [itemRef, setNodeRef])

    // It keeps its width when there are fewer columns, so it is back once there are more
    const width = Math.min(section.width, columns)

    // The edges work with the arrow keys too
    const getSliderProps = (label: string, value: number, max: number, keys: [string, string], onChange: (value: number) => void) => ({
        role: 'slider',
        tabIndex: disabled ? -1 : 0,
        'aria-label': `${label} of ${choice.name}`,
        'aria-valuemin': 1,
        'aria-valuemax': max,
        'aria-valuenow': value,
        'aria-disabled': disabled,
        onKeyDown: (event: KeyboardEvent) => {
            const step = keys.indexOf(event.key) * 2 - 1
            if(disabled || !keys.includes(event.key)) return
            event.preventDefault()
            const next = Math.min(Math.max(value + step, 1), max)
            if(next !== value) onChange(next)
        }
    })

    return(
        <li
          ref={setItemRef}
          style={area.style}
          className={cn('relative min-w-0', area.className, isResizing && 'z-10')}
        >
            <div
              className={cn(
                  cardClass,
                  isResizing && 'opacity-80 shadow-md',
                  // The copy is what moves. This one stays for the keyboard, which needs the focus.
                  isDragging && 'opacity-0'
              )}
            >
                <TileContent
                  section={section}
                  choice={choice}
                  disabled={disabled}
                  handleProps={{ ref: setActivatorNodeRef, ...attributes, ...listeners }}
                  onTitleChange={onTitleChange}
                  onRemove={onRemove}
                />
                {columns > 1 && (
                    <>
                        {/* For sections at the right side of the screen, where there is no space to drag the other edge */}
                        <div {...getHandleProps('left')} aria-hidden className={cn(handleClass, 'inset-y-3 left-0 hidden w-3 cursor-ew-resize rounded-l-2xl @xl:flex')}>
                            <div className='h-8 w-1 rounded-full bg-border'/>
                        </div>
                        <div {...getHandleProps('right')} {...getSliderProps('Width', width, columns, ['ArrowLeft', 'ArrowRight'], (width) => onResize({ width }))} className={cn(handleClass, 'inset-y-3 right-0 hidden w-3 cursor-ew-resize rounded-r-2xl @xl:flex')}>
                            <div className='h-8 w-1 rounded-full bg-border'/>
                        </div>
                    </>
                )}
                <div {...getHandleProps('bottom')} {...getSliderProps('Height', section.height, maxSectionHeight, ['ArrowUp', 'ArrowDown'], (height) => onResize({ height }))} className={cn(handleClass, 'inset-x-3 bottom-0 flex h-3 cursor-ns-resize rounded-b-2xl')}>
                    <div className='h-1 w-8 rounded-full bg-border'/>
                </div>
            </div>
            {/* Where the section will be when it is let go */}
            {(isDragging || isResizing) && <div aria-hidden data-snap-outline className='pointer-events-none absolute inset-0 rounded-2xl border-2 border-dashed border-primary bg-primary/5'/>}
        </li>
    )
}
