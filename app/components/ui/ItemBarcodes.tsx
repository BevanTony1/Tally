'use client'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitSelect from './UnitSelect'
import { units, type ItemBarcodeValues, type Unit } from '@/app/lib/item-options'
import { maxBarcodes } from '@/app/lib/barcode-options'

type ItemBarcodesProps = {
    ownUnit: Unit
    // The other units of the item, as they are filled in now
    otherUnits: Unit[]
    value: ItemBarcodeValues[]
    // typingIn is a name for the input, when the change comes from typing
    onChange: (value: ItemBarcodeValues[], typingIn?: string) => void
    error: React.ReactNode
}

// The barcodes of an item, in its form
export default function ItemBarcodes({ ownUnit, otherUnits, value, onChange, error }: ItemBarcodesProps){
    const tableRef = useRef<HTMLDivElement>(null)
    // Only after adding a line here, so opening the form or undo doesn't move the focus
    const hasAdded = useRef(false)
    const isFull = value.length >= maxBarcodes

    // Without the empty lines at the end, like the one after the last scan. One in between stays, so the numbers of the lines are right.
    const filled = value.slice(0, value.findLastIndex(({ code }) => code.trim() !== '') + 1)

    useEffect(() => {
        if(!hasAdded.current) return
        hasAdded.current = false
        tableRef.current?.querySelector<HTMLInputElement>('tbody tr:last-child input')?.focus()
    }, [value.length])

    const addLine = () => {
        if(isFull) return
        hasAdded.current = true
        onChange([...value, { code: '', unit: '' }])
    }
    const changeLine = (index: number, changes: Partial<ItemBarcodeValues>, typingIn?: string) => (
        onChange(value.map((line, other) => other === index ? { ...line, ...changes } : line), typingIn && `barcode-${typingIn}-${index}`)
    )

    // A scanner types the code and presses Enter. That starts the next line instead of saving the item.
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
        // Enter can also confirm what is typed with an input method, like for Japanese
        if(event.key !== 'Enter' || event.nativeEvent.isComposing) return
        event.preventDefault()
        if(value[index].code.trim() !== '' && index === value.length - 1) addLine()
    }

    return(
        <div className='grid content-start gap-3'>
            <input type='hidden' name='barcodes' value={JSON.stringify(filled)}/>
            <div className='flex flex-wrap items-center justify-between gap-4'>
                <p className='text-sm text-muted-foreground'>What a scanner reads from the item. Each unit can have its own, like the barcode on a box.</p>
                <Button type='button' variant='outline' disabled={isFull} onClick={addLine}><RiAddLine/> Add barcode</Button>
            </div>
            {error}
            {value.length > 0 && (
                <div ref={tableRef}>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableIndexHead/>
                                <TableHead>Barcode</TableHead>
                                <TableHead>Unit</TableHead>
                                <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {value.map((line, index) => {
                                const unit = line.unit || ownUnit
                                // The one of the line stays when it was removed from the other units meanwhile
                                const options = [...new Set([ownUnit, ...otherUnits, unit])]
                                return(
                                    <TableRow key={index}>
                                        <TableIndexCell index={index}/>
                                        <TableCell><Input aria-label={`Barcode on line ${index + 1}`} type='text' placeholder='Scan or type it' value={line.code} onChange={(event) => changeLine(index, { code: event.target.value }, 'code')} onKeyDown={(event) => handleKeyDown(event, index)} autoComplete='off' maxLength={64} className='min-w-40'/></TableCell>
                                        <TableCell className='min-w-40'>{options.length > 1 ? <UnitSelect aria-label={`Unit of the barcode on line ${index + 1}`} options={options} value={unit} onChange={(unit) => changeLine(index, { unit: unit === ownUnit ? '' : unit })}/> : units[unit].label}</TableCell>
                                        <TableCell><Button type='button' size='sm' variant='ghost' onClick={() => onChange(value.filter((_, other) => other !== index))} aria-label={`Remove barcode on line ${index + 1}`}><RiCloseLine/></Button></TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}
        </div>
    )
}
