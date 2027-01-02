'use client'
import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import ItemPicker from './ItemPicker'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitSelect from './UnitSelect'
import { formatCents } from '@/app/lib/amounts'
import { units, type Unit } from '@/app/lib/item-options'
import { emptySaleLine, findSavedLine, getLineSize, isOutdatedLine, lineAmountText, sumLines, toSentLines, type SaleLineValues, type SavedSaleLine, type SellableItem } from '@/app/lib/sale-line-options'
import { addTax, taxedTotals, type Tax } from '@/app/lib/tax-options'
import { sizeText } from '@/app/lib/unit-options'
import { cn } from '@/lib/utils'

type SaleLinesFieldProps = {
    items: SellableItem[]
    lines: SaleLineValues[]
    tax: Tax
    // What was quoted, to tell when a unit isn't the same anymore
    savedLines?: SavedSaleLine[]
    error?: string
    // typingIn is a name for the input when the change comes from typing
    onChange: (lines: SaleLineValues[], typingIn?: string) => void
}

// The lines of an invoice or a quotation, with what they add up to. Sends the lines, the total and the tax with the form.
export default function SaleLinesField({ items, lines, tax, savedLines = [], error, onChange }: SaleLinesFieldProps){
    const showAmount = useAmounts()

    const changeLine = (index: number, changes: Partial<SaleLineValues>, typingIn?: string) => (
        onChange(lines.map((line, other) => other === index ? { ...line, ...changes } : line), typingIn && `${typingIn}-${index}`)
    )
    // The price of the item comes along, and can be changed after that
    const pickUnit = (index: number, itemId: string, unit?: Unit) => {
        const item = items.find((item) => String(item.id) === itemId)
        const other = item?.units.find((option) => option.unit === unit)
        changeLine(index, { itemId, unit: other?.unit ?? '', price: (other ?? item)?.price ?? '' })
    }
    const { total, taxAmount } = addTax(sumLines(lines), tax)

    return(
        <div className='grid gap-3'>
            <input type='hidden' name='lines' value={JSON.stringify(toSentLines(lines, items))}/>
            {/* What the screen says, so the server can check that it still applies */}
            <input type='hidden' name='total' value={formatCents(total)}/>
            <input type='hidden' name='taxAmount' value={formatCents(taxAmount)}/>
            <div className='flex flex-wrap items-center justify-between gap-4'>
                <h2 className='text-sm font-medium'>Items</h2>
                <Button type='button' variant='outline' onClick={() => onChange([...lines, emptySaleLine])}><RiAddLine data-icon='inline-start'/>Add item</Button>
            </div>
            {error && <p className='text-red-500 text-sm'>{error}</p>}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableIndexHead/>
                        <TableHead>Item</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className='w-32'>Quantity</TableHead>
                        <TableHead className='w-36'>Price per unit</TableHead>
                        <TableHead className='w-32 text-right'>Amount</TableHead>
                        <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {lines.map((line, index) => {
                        const item = items.find((item) => String(item.id) === line.itemId)
                        const unit = (line.unit || item?.unit) as Unit | undefined
                        // The one of the line stays when it was removed from the item meanwhile
                        const options = item && unit ? [...new Set([item.unit, ...item.units.map((other) => other.unit), unit])] : []
                        const size = getLineSize(line, item)
                        const savedSize = findSavedLine(line, item, savedLines)?.unitSize
                        const amount = lineAmountText(line)
                        return(
                            <TableRow key={index}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-64'><ItemPicker aria-label={`Item on line ${index + 1}`} items={items} value={line.itemId} onChange={(itemId, unit) => pickUnit(index, itemId, unit)}/></TableCell>
                                <TableCell className='min-w-32'>
                                    {item && unit && (options.length > 1 ? <UnitSelect aria-label={`Unit on line ${index + 1}`} options={options} value={unit} onChange={(unit) => pickUnit(index, line.itemId, unit)}/> : units[unit].label)}
                                    {item && size && sizeText(size, item.unit) && <span className='mt-1 block text-xs text-muted-foreground'>{sizeText(size, item.unit)}</span>}
                                    {item && unit && size === undefined && <span className='mt-1 block text-xs whitespace-normal text-red-500'>Not sold per {units[unit].label} anymore. Choose another unit.</span>}
                                    {item && savedSize && isOutdatedLine(line, items, savedLines) && <span className='mt-1 block text-xs whitespace-normal text-red-500'>Was {savedSize} {units[item.unit].label} when it was quoted. Check the quantity and the price.</span>}
                                </TableCell>
                                <TableCell><Input aria-label={`Quantity on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0' value={line.quantity} onChange={(event) => changeLine(index, { quantity: event.target.value }, 'quantity')} autoComplete='off' maxLength={14} className='min-w-20'/></TableCell>
                                <TableCell><Input aria-label={`Price per unit on line ${index + 1}`} type='text' inputMode='decimal' placeholder='0.00' value={line.price} onChange={(event) => changeLine(index, { price: event.target.value }, 'price')} autoComplete='off' maxLength={13} className='min-w-24'/></TableCell>
                                <TableCell className='text-right tabular-nums'>{amount !== null && showAmount(amount)}</TableCell>
                                <TableCell>
                                    <Button type='button' size='sm' variant='ghost' disabled={lines.length === 1} onClick={() => onChange(lines.filter((_, other) => other !== index))} aria-label={`Remove line ${index + 1}`}><RiCloseLine/></Button>
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
            {/* Outside the table, which scrolls sideways on a small screen */}
            <dl className='grid gap-2 rounded-lg bg-muted/50 p-3 text-sm'>
                {taxedTotals({ total: formatCents(total), taxMode: tax.mode, taxName: tax.name, taxRate: tax.rate, taxAmount: formatCents(taxAmount) }).map(({ label, amount, isTotal }) => (
                    <div key={label} className={cn('flex items-baseline justify-between gap-4', isTotal && 'text-lg font-medium')}>
                        <dt>{label}</dt>
                        <dd className='tabular-nums'>{showAmount(amount)}</dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}
