'use client'
import { useState } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type DatePickerProps = {
    id: string
    name: string
    // The id of the label, so the button is read out with both its label and its date
    labelId: string
    // Like 2026-12-28, or empty without a date
    value: string
    onChange: (value: string) => void
}

export default function DatePicker({ id, name, labelId, value, onChange }: DatePickerProps){
    const [isOpen, setIsOpen] = useState(false)
    // Reads the date in the local time zone. new Date(value) would use UTC, which can be a day off.
    const parsed = parseISO(value)
    const date = isValid(parsed) ? parsed : undefined

    const pick = (picked: string) => {
        if(picked !== value) onChange(picked)
        setIsOpen(false)
    }

    return(
        <>
            <input type='hidden' name={name} value={value}/>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <PopoverTrigger
                  render={<Button id={id} variant='outline' aria-labelledby={`${labelId} ${id}`} className='w-full justify-start font-normal'/>}
                >
                    <CalendarIcon data-icon='inline-start'/>
                    {date ? format(date, 'PPP') : <span className='text-muted-foreground'>Pick a date</span>}
                </PopoverTrigger>
                {/* The calendar focuses the picked day itself. The popover would focus the previous month button. */}
                <PopoverContent initialFocus={false} className='w-auto gap-0 p-0' align='start' aria-labelledby={labelId}>
                    {/* Required, so clicking the picked day again keeps it. Clear removes it. */}
                    <Calendar mode='single' required autoFocus selected={date} defaultMonth={date} onSelect={(day) => pick(format(day, 'yyyy-MM-dd'))}/>
                    {value && (
                        <div className='grid px-3 pb-3'>
                            <Button variant='ghost' size='sm' onClick={() => pick('')}>Clear date</Button>
                        </div>
                    )}
                </PopoverContent>
            </Popover>
        </>
    )
}
