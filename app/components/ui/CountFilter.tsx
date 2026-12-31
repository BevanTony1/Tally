'use client'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { countFilterNames, countFilters, type CountFilterName } from '@/app/lib/count-options'

const items = countFilterNames.map((name) => ({ value: name, label: countFilters[name].label }))

export default function CountFilter({ value, onChange }: { value: CountFilterName, onChange: (value: CountFilterName) => void }){
    return(
        <div className='flex items-center gap-2'>
            <Label htmlFor='count-filter'>Show</Label>
            <Select items={items} value={value} onValueChange={(value) => onChange(value ?? 'all')}>
                <SelectTrigger id='count-filter' className='w-36'>
                    <SelectValue/>
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
                        {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                    </SelectGroup>
                </SelectContent>
            </Select>
        </div>
    )
}
