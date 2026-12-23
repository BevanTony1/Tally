'use client'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { pageIconNames, pageIcons, type PageIconName } from '@/app/lib/page-icons'

type IconSelectProps = {
    id?: string
    name?: string
    value?: PageIconName
    defaultValue?: PageIconName
    onValueChange?: (icon: PageIconName) => void
    disabled?: boolean
    className?: string
    'aria-label'?: string
}

const items = pageIconNames.map((name) => ({ value: name, label: pageIcons[name].label }))

function IconOption({ name }: { name: PageIconName }){
    const { Icon, label } = pageIcons[name]
    return <span className='flex items-center gap-1.5'><Icon/> {label}</span>
}

export default function IconSelect({ id, name, value, defaultValue, onValueChange, disabled, className, 'aria-label': ariaLabel }: IconSelectProps){
    return(
        <Select
          name={name}
          items={items}
          value={value}
          defaultValue={defaultValue}
          onValueChange={(icon) => { if(icon) onValueChange?.(icon) }}
          disabled={disabled}
        >
            <SelectTrigger id={id} aria-label={ariaLabel} className={className}>
                <SelectValue>{(icon: PageIconName) => <IconOption name={icon}/>}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {pageIconNames.map((icon) => (
                    <SelectItem key={icon} value={icon}><IconOption name={icon}/></SelectItem>
                ))}
            </SelectContent>
        </Select>
    )
}
