'use client'
import { RiInformationLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

// An icon that explains something next to it. It looks like a tooltip, but is a popover, because a tooltip
// closes when its icon is clicked and never opens on a touch screen.
export default function InfoTip({ label, text }: { label: string, text: string }){
    return(
        <Popover>
            <PopoverTrigger openOnHover delay={0} render={<Button size='icon-xs' variant='ghost' className='text-muted-foreground' aria-label={`About ${label}`}/>}><RiInformationLine/></PopoverTrigger>
            <PopoverContent side='top' className='w-fit max-w-xs rounded-2xl bg-foreground px-3 py-1.5 text-xs text-background'>{text}</PopoverContent>
        </Popover>
    )
}
