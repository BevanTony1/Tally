'use client'
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { LocationOption } from '@/app/lib/location-options'

type LocationFieldProps = {
    id: string
    // Sends the id of the location with the form
    name?: string
    label?: string
    locations: LocationOption[]
    // The id of the chosen location, or empty
    value: string
    onChange: (value: string) => void
    // The error, or what helps to choose
    children?: ReactNode
}

// Leave it out when there is only one location, the actions use that one by themselves
export default function LocationField({ id, name, label = 'Location', locations, value, onChange, children }: LocationFieldProps){
    const items = [{ value: null, label: 'Choose a location' }, ...locations.map((location) => ({ value: String(location.id), label: location.name }))]
    // It can be deleted while the form is open
    const chosen = items.some((item) => item.value === value) ? value : null

    return(
        <div className='grid content-start gap-2'>
            <Label htmlFor={id}>{label}</Label>
            <Select name={name} items={items} value={chosen} onValueChange={(value) => onChange(value ?? '')}>
                <SelectTrigger id={id} className='w-full min-w-0'>
                    <SelectValue/>
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
                        {items.map((item) => item.value !== null && <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                    </SelectGroup>
                </SelectContent>
            </Select>
            {children}
        </div>
    )
}
