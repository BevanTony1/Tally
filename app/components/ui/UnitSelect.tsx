import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { units, type Unit } from '@/app/lib/item-options'

type UnitSelectProps = {
    'aria-label': string
    options: Unit[]
    value: Unit
    onChange: (unit: Unit) => void
    size?: 'sm' | 'default'
}

// Chooses one of the units of an item on a line
export default function UnitSelect({ 'aria-label': label, options, value, onChange, size }: UnitSelectProps){
    const items = options.map((name) => ({ value: name, label: units[name].label }))
    return(
        <Select items={items} value={value} onValueChange={(unit) => unit && unit !== value && onChange(unit)}>
            <SelectTrigger aria-label={label} size={size} className='w-full'><SelectValue/></SelectTrigger>
            <SelectContent>{items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
    )
}
