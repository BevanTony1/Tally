'use client'
import { useState, type KeyboardEvent, type RefObject } from 'react'
import { RiSearchLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { useAmounts } from './CurrencyProvider'
import { findBarcode, hasBarcodeLike, isScanned } from '@/app/lib/barcode-options'
import { unitWord, type Unit } from '@/app/lib/item-options'
import type { PosListData } from '@/app/lib/list-data'
import { getSellUnits } from '@/app/lib/unit-options'

export type PosItem = PosListData['items'][number]

// More than fits on a screen, but not so many that a long catalog gets slow
const maxShown = 60

export const canSell = (item: PosItem) => getSellUnits(item).length > 0 && (!item.hasStock || Number(item.onHand) > 0)

function stockText(item: PosItem){
    if(getSellUnits(item).length === 0) return 'No price'
    if(!item.hasStock) return 'No stock needed'
    return canSell(item) ? `${item.onHand} on hand` : 'Out of stock'
}

type PosItemsProps = {
    items: PosItem[]
    // In the unit of its barcode, or in the one it is usually sold in. Returns why it can't be added, or nothing.
    onAdd: (item: PosItem, unit?: Unit) => string | undefined
    searchRef: RefObject<HTMLInputElement | null>
}

export default function PosItems({ items, onAdd, searchRef }: PosItemsProps){
    const showAmount = useAmounts()
    const [query, setQuery] = useState('')
    const [message, setMessage] = useState('')
    const text = query.trim().toLowerCase()
    const matchesName = (item: PosItem) => item.name.toLowerCase().includes(text) || item.sku.toLowerCase().includes(text)
    const results = text === '' ? items : items.filter((item) => matchesName(item) || hasBarcodeLike(item, text))

    const handleQuery = (query: string) => {
        setQuery(query)
        setMessage('')
    }

    const addScanned = (item: PosItem) => {
        if(!canSell(item)) return `${item.name} can't be sold: ${stockText(item).toLowerCase()}.`
        const barcode = findBarcode(item, query)
        if(!barcode) return onAdd(item)
        const unit = barcode.unit ?? item.unit
        return getSellUnits(item).some((option) => option.unit === unit) ? onAdd(item, unit) : `${item.name} has no price per ${unitWord(unit)}, so that can't be sold.`
    }

    // A scanner types the code and presses Enter
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if(event.key !== 'Enter' || text === '') return
        event.preventDefault()
        const item = items.find((item) => isScanned(item, query)) ?? (results.length === 1 && matchesName(results[0]) ? results[0] : undefined)
        const problem = item ? addScanned(item)
            : results.length === 0 ? `Nothing found for "${query.trim()}".`
            // It can be the code of something else, so it isn't sold without the cashier choosing it
            : results.length === 1 ? 'This is only a part of a barcode, so tap the item if it is the right one.'
            : 'More than one item matches, so tap the right one.'
        if(!problem) return handleQuery('')
        // Selected, so the next scan replaces it
        event.currentTarget.select()
        setMessage(problem)
    }

    return(
        <section aria-label='Items' className='flex min-w-0 flex-col gap-3'>
            <InputGroup>
                <InputGroupAddon><RiSearchLine/></InputGroupAddon>
                <InputGroupInput ref={searchRef} type='search' autoFocus autoComplete='off' placeholder='Search by name, SKU or barcode, or scan...' aria-label='Search items' value={query} onChange={(event) => handleQuery(event.target.value)} onKeyDown={handleKeyDown}/>
            </InputGroup>
            <p role='status' className='text-sm text-red-500 empty:hidden'>{message}</p>
            {/* Scrolls by itself when the cart is below it, so the cart stays close */}
            <div className='grid max-h-[45svh] grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3 overflow-y-auto p-1 @2xl:max-h-none @2xl:overflow-visible'>
                {results.slice(0, maxShown).map((item) => {
                    // The unit it is added in
                    const option = getSellUnits(item).at(0)
                    return(
                        <Button key={item.id} type='button' variant='outline' disabled={!canSell(item)} onClick={() => onAdd(item)} className='h-auto min-h-28 flex-col items-start justify-between gap-2 rounded-2xl p-3 text-left whitespace-normal'>
                            <span className='grid gap-0.5'>
                                <span className='line-clamp-2 wrap-anywhere'>{item.name}</span>
                                <span className='text-xs font-normal wrap-anywhere text-muted-foreground'>{item.sku}</span>
                            </span>
                            <span className='grid gap-0.5'>
                                {option && <span className='tabular-nums'>{showAmount(option.price)}{option.unit !== item.unit && ` per ${unitWord(option.unit)}`}</span>}
                                <span className='text-xs font-normal text-muted-foreground'>{stockText(item)}</span>
                            </span>
                        </Button>
                    )
                })}
            </div>
            {results.length === 0 && <p className='py-8 text-center text-sm text-muted-foreground'>{items.length === 0 ? 'No items yet. Add them on the Items page.' : 'No items match your search.'}</p>}
            {results.length > maxShown && <p className='text-sm text-muted-foreground'>Showing {maxShown} of {results.length} items. Search to find the others.</p>}
        </section>
    )
}
