import { TableCell } from '@/components/ui/table'
import { units, type Unit } from '@/app/lib/item-options'
import { sizeText } from '@/app/lib/unit-options'

// The unit of a line, and how many of the own unit of the item are in one when that is another one
export default function UnitCell({ line }: { line: { unit: Unit, ownUnit: Unit, unitSize: string } }){
    const text = sizeText(line.unitSize, line.ownUnit)
    return <TableCell>{units[line.unit].label}{text && <span className='block text-xs text-muted-foreground'>{text}</span>}</TableCell>
}
