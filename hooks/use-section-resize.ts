import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import type { SectionPlace } from '@/app/lib/dashboard-grid'

export type Edge = 'left' | 'right' | 'bottom'

// How close to a size, in pixels, the edge sticks to it
const magnetDistance = 14
// How close to the top or bottom of the screen, in pixels, the page starts to scroll
const scrollDistance = 48

export const slide = { duration: 200, easing: 'ease-out' }
export const reducesMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

type Drag = {
    edge: Edge
    // The tile is what follows the pointer, inside the item that has the place in the grid
    grid: HTMLElement
    item: HTMLElement
    tile: HTMLElement
    // Where the tile was when dragging started, from the corner of the grid
    start: { left: number, top: number, width: number, height: number }
    pointer: { x: number, y: number }
    // From the edge to where it was grabbed, so it doesn't jump
    grabbedAt: number
    // The size in columns or rows, before dragging and now
    initial: number
    value: number
    // The last column it covers, which stays when the left edge moves
    lastColumn: number
    // Whether the pointer asks for more or less than there can be, so scrolling has no use
    isAtLimit: boolean
    frame: number
    clearPreview: () => void
}

type SectionResizeOptions = {
    maxHeight: number
    disabled: boolean
    // The size to make room for while dragging, or null for the saved size. The left edge changes the column too.
    onPreview: (size: Partial<SectionPlace> | null) => void
    onResize: (size: Partial<SectionPlace>) => void
}

// Resizes a section of a grid by its edges. The tile follows the pointer, and takes the closest size when let go.
export function useSectionResize({ maxHeight, disabled, onPreview, onResize }: SectionResizeOptions){
    const dragRef = useRef<Drag | null>(null)
    const [isResizing, setIsResizing] = useState(false)

    useEffect(() => () => {
        if(!dragRef.current) return
        cancelAnimationFrame(dragRef.current.frame)
        document.body.style.paddingBottom = ''
        // Otherwise the section keeps the size it had when dragging was cut off
        dragRef.current.clearPreview()
        dragRef.current = null
    }, [])

    const toSize = ({ edge, lastColumn }: Drag, value: number): Partial<SectionPlace> => {
        if(edge === 'bottom') return { height: value }
        return edge === 'left' ? { column: lastColumn - value + 1, width: value } : { width: value }
    }

    // The size of a column or row, and how many there can be
    const measure = (grid: HTMLElement, edge: Edge) => {
        const style = getComputedStyle(grid)
        const columns = style.gridTemplateColumns.split(' ')
        return edge === 'bottom'
            ? { track: parseFloat(style.gridAutoRows), gap: parseFloat(style.rowGap), max: maxHeight }
            : { track: parseFloat(columns[0]), gap: parseFloat(style.columnGap), max: columns.length }
    }

    const update = (drag: Drag) => {
        const { edge, grid, item, tile, start, pointer, grabbedAt } = drag
        const { track, gap, max } = measure(grid, edge)
        const corner = grid.getBoundingClientRect()
        const x = pointer.x - grabbedAt - corner.left
        const y = pointer.y - grabbedAt - corner.top
        const right = start.left + start.width

        // The length the pointer asks for, and the space there is
        const [asked, space] = edge === 'bottom'
            ? [y - start.top, max * (track + gap) - gap]
            : edge === 'right' ? [x - start.left, corner.width - start.left] : [right - x, right]
        const free = clamp(asked, track, space)
        drag.isAtLimit = free !== asked
        const value = clamp(Math.round((free + gap) / (track + gap)), 1, max)
        const snapped = value * (track + gap) - gap
        const length = Math.abs(free - snapped) < magnetDistance ? snapped : free

        if(value !== drag.value){
            drag.value = value
            // Right away, because the item can move to another row and the tile is placed from there
            flushSync(() => onPreview(value === drag.initial ? null : toSize(drag, value)))
        }

        const width = edge === 'bottom' ? start.width : length
        const height = edge === 'bottom' ? length : start.height
        const left = edge === 'left' ? right - length : start.left
        const newCorner = grid.getBoundingClientRect()
        const place = item.getBoundingClientRect()
        tile.style.width = `${width}px`
        tile.style.height = `${height}px`
        tile.style.transform = `translate(${newCorner.left + left - place.left}px, ${newCorner.top + start.top - place.top}px)`
    }

    const startResize = (edge: Edge) => (event: PointerEvent<HTMLElement>) => {
        const tile = event.currentTarget.parentElement
        const item = tile?.parentElement
        const grid = item?.parentElement
        if(disabled || event.button !== 0 || dragRef.current || !tile || !item || !grid) return
        // Also keeps text from being selected
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)

        // It can still be sliding to its place, and then it would be measured somewhere else
        item.getAnimations().forEach((animation) => animation.finish())
        const corner = grid.getBoundingClientRect()
        const place = item.getBoundingClientRect()
        const { track, gap } = measure(grid, edge)
        const initial = Math.round(((edge === 'bottom' ? place.height : place.width) + gap) / (track + gap))
        const drag: Drag = {
            edge, grid, item, tile, initial,
            value: initial,
            lastColumn: edge === 'bottom' ? 0 : Math.round((place.right - corner.left + gap) / (track + gap)),
            start: { left: place.left - corner.left, top: place.top - corner.top, width: place.width, height: place.height },
            pointer: { x: event.clientX, y: event.clientY },
            grabbedAt: edge === 'bottom' ? event.clientY - place.bottom : event.clientX - place[edge],
            isAtLimit: false,
            frame: 0,
            clearPreview: () => onPreview(null)
        }
        dragRef.current = drag
        setIsResizing(true)
        // Space to scroll into below the page, or a section at the bottom couldn't become higher
        if(edge === 'bottom') document.body.style.paddingBottom = `${(maxHeight - initial) * (track + gap)}px`

        // Once per frame, which also follows the page when it scrolls
        const loop = () => {
            if(edge === 'bottom' && !drag.isAtLimit){
                if(drag.pointer.y > window.innerHeight - scrollDistance) window.scrollBy(0, 10)
                else if(drag.pointer.y < scrollDistance) window.scrollBy(0, -10)
            }
            update(drag)
            drag.frame = requestAnimationFrame(loop)
        }
        drag.frame = requestAnimationFrame(loop)
    }

    const moveResize = (event: PointerEvent<HTMLElement>) => {
        if(dragRef.current) dragRef.current.pointer = { x: event.clientX, y: event.clientY }
    }

    const endResize = (isSaved: boolean) => () => {
        const drag = dragRef.current
        if(!drag) return
        cancelAnimationFrame(drag.frame)
        if(isSaved) update(drag)
        dragRef.current = null

        const { tile, value, initial } = drag
        const from = tile.getBoundingClientRect()
        flushSync(() => {
            setIsResizing(false)
            onPreview(null)
            // Only counts as one change, so undo goes back to the size before dragging
            if(isSaved && value !== initial) onResize(toSize(drag, value))
        })
        tile.style.width = tile.style.height = tile.style.transform = ''
        document.body.style.paddingBottom = ''
        if(reducesMotion()) return
        const to = tile.getBoundingClientRect()
        tile.animate([
            { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, width: `${from.width}px`, height: `${from.height}px` },
            { transform: 'none', width: `${to.width}px`, height: `${to.height}px` }
        ], slide)
    }

    // Goes on a handle directly inside the tile
    const getHandleProps = (edge: Edge) => ({
        'data-resize': edge,
        onPointerDown: startResize(edge),
        onPointerMove: moveResize,
        onPointerUp: endResize(true),
        onPointerCancel: endResize(false)
    })

    return { isResizing, getHandleProps }
}
