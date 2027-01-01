'use client'
import { RiAddLine, RiCloseLine, RiSubtractLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAmounts } from './CurrencyProvider'
import { formatCents, formatThousandths, lineCents, toThousandths } from '@/app/lib/amounts'
import type { PosItem } from './PosItems'
import UnitSelect from './UnitSelect'
import { unitWord, type Unit } from '@/app/lib/item-options'
import { getSellUnits, sizeText, type SellUnit } from '@/app/lib/unit-options'

export type CartLine = {
    // As it is now, or as it was when it was added once it can't be found anymore
    item: PosItem
    unit: Unit
    // That unit as it is now, or nothing when it can't be sold in it anymore
    option: SellUnit | undefined
    quantity: string
    problem: string | null
}

const one = BigInt(1000)

export const changeQuantity = (quantity: string, by: 1 | -1) => {
    const next = (toThousandths(quantity) ?? BigInt(0)) + one * BigInt(by)
    return formatThousandths(next > BigInt(0) ? next : one)
}

type PosCartProps = {
    lines: CartLine[]
    onQuantityChange: (itemId: number, quantity: string) => void
    onUnitChange: (itemId: number, unit: Unit) => void
    onRemove: (itemId: number) => void
}

export default function PosCart({ lines, onQuantityChange, onUnitChange, onRemove }: PosCartProps){
    const showAmount = useAmounts()
    if(lines.length === 0) return <p className='py-6 text-center text-sm text-muted-foreground'>Tap an item to add it.</p>

    return(
        <ul className='grid gap-4'>
            {lines.map(({ item, unit, option, quantity, problem }) => {
                const cents = lineCents(quantity, option?.price ?? '')
                const names = [...new Set([...getSellUnits(item).map((other) => other.unit), unit])]
                const size = option && sizeText(option.size, item.unit)
                return(
                    <li key={item.id} className='grid gap-2'>
                        <div className='flex items-start justify-between gap-2'>
                            <div className='grid min-w-0 gap-0.5'>
                                <span className='font-medium wrap-anywhere'>{item.name}</span>
                                {option && <span className='text-xs text-muted-foreground tabular-nums'>{showAmount(option.price)} {unit === item.unit ? 'each' : `per ${unitWord(unit)}${size ? ` of ${size}` : ''}`}</span>}
                            </div>
                            <Button type='button' size='icon-sm' variant='ghost' onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`}><RiCloseLine/></Button>
                        </div>
                        {names.length > 1 && <UnitSelect size='sm' aria-label={`Unit of ${item.name}`} options={names} value={unit} onChange={(unit) => onUnitChange(item.id, unit)}/>}
                        <div className='flex items-center justify-between gap-2'>
                            <div className='flex items-center gap-1'>
                                <Button type='button' size='icon' variant='outline' disabled={(toThousandths(quantity) ?? BigInt(0)) <= one} onClick={() => onQuantityChange(item.id, changeQuantity(quantity, -1))} aria-label={`One less of ${item.name}`}><RiSubtractLine/></Button>
                                <Input type='text' inputMode='decimal' autoComplete='off' maxLength={14} aria-label={`Quantity of ${item.name}`} aria-invalid={problem !== null} value={quantity} onChange={(event) => onQuantityChange(item.id, event.target.value)} className='w-20 text-center tabular-nums'/>
                                <Button type='button' size='icon' variant='outline' onClick={() => onQuantityChange(item.id, changeQuantity(quantity, 1))} aria-label={`One more of ${item.name}`}><RiAddLine/></Button>
                            </div>
                            <span className='tabular-nums'>{cents !== null && showAmount(formatCents(cents))}</span>
                        </div>
                        {problem && <p className='text-sm text-red-500'>{problem}</p>}
                    </li>
                )
            })}
        </ul>
    )
}
