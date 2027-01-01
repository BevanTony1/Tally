import { RiAddLine, RiCloseLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import InfoTip from './InfoTip'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import UnitSelect from './UnitSelect'
import { unitNames, units, type ItemUnitValues, type Unit } from '@/app/lib/item-options'

type ItemUnitsProps = {
    ownUnit: Unit
    value: ItemUnitValues[]
    // typingIn is a name for the input, when the change comes from typing
    onChange: (value: ItemUnitValues[], typingIn?: string) => void
    error: React.ReactNode
}

// The other units of an item, in its form
export default function ItemUnits({ ownUnit, value, onChange, error }: ItemUnitsProps){
    // Each unit can be in here once
    const free = unitNames.filter((name) => name !== ownUnit && !value.some(({ unit }) => unit === name))
    const changeLine = (index: number, changes: Partial<ItemUnitValues>, typingIn?: string) => (
        onChange(value.map((line, other) => other === index ? { ...line, ...changes } : line), typingIn && `unit-${typingIn}-${index}`)
    )

    return(
        <div className='col-span-full grid content-start gap-3'>
            <input type='hidden' name='units' value={JSON.stringify(value)}/>
            <div className='flex flex-wrap items-center justify-between gap-4'>
                <div className='flex items-center gap-2'>
                    <h2 className='text-sm font-medium'>Other units</h2>
                    <InfoTip label='Other units' text='For buying or selling in something else, like a box of 12. Stock is always counted in the unit of the item.'/>
                </div>
                <Button type='button' variant='outline' disabled={free.length === 0} onClick={() => onChange([...value, { unit: free[0], size: '', price: '' }])}><RiAddLine/> Add unit</Button>
            </div>
            {error}
            {value.length > 0 && (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Unit</TableHead>
                            <TableHead>How many are in one</TableHead>
                            <TableHead className='w-44'>Price for one</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Remove</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {value.map((line, index) => (
                            <TableRow key={index}>
                                <TableIndexCell index={index}/>
                                <TableCell className='min-w-40'><UnitSelect aria-label={`Unit on line ${index + 1}`} options={unitNames.filter((name) => name === line.unit || free.includes(name))} value={line.unit} onChange={(unit) => changeLine(index, { unit })}/></TableCell>
                                <TableCell>
                                    <div className='flex items-center gap-2'>
                                        <Input aria-label={`How many are in one on line ${index + 1}`} type='text' inputMode='decimal' placeholder='12' value={line.size} onChange={(event) => changeLine(index, { size: event.target.value }, 'size')} autoComplete='off' maxLength={14} className='w-28'/>
                                        <span>{units[ownUnit].label}</span>
                                    </div>
                                </TableCell>
                                <TableCell><Input aria-label={`Price for one on line ${index + 1}`} type='text' inputMode='decimal' placeholder='Not sold' value={line.price} onChange={(event) => changeLine(index, { price: event.target.value }, 'price')} autoComplete='off' maxLength={13} className='min-w-24'/></TableCell>
                                <TableCell><Button type='button' size='sm' variant='ghost' onClick={() => onChange(value.filter((_, other) => other !== index))} aria-label={`Remove line ${index + 1}`}><RiCloseLine/></Button></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </div>
    )
}
