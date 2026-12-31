'use client'
import type { ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type AmountFieldProps = {
    id: string
    name: string
    label: string
    value: string
    onChange: (value: string) => void
    error?: string
    // What helps to fill it in
    children?: ReactNode
}

// An amount of money that is typed
export default function AmountField({ id, name, label, value, onChange, error, children }: AmountFieldProps){
    return(
        <div className='grid content-start gap-2'>
            <Label htmlFor={id}>{label}</Label>
            <Input id={id} name={name} type='text' inputMode='decimal' autoComplete='off' maxLength={20} placeholder='0.00' value={value} onChange={(event) => onChange(event.target.value)} aria-required aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className='tabular-nums'/>
            {error && <p id={`${id}-error`} className='text-red-500 text-sm'>{error}</p>}
            {children}
        </div>
    )
}
