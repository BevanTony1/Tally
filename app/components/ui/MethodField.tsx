'use client'
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { PaymentOption } from '@/app/lib/payment-options'

type MethodFieldProps = {
    id: string
    // Sends the key of the method with the form
    name: string
    label?: string
    methods: PaymentOption[]
    value: string
    onChange: (method: string) => void
    // The error, or what helps to choose
    children?: ReactNode
}

export default function MethodField({ id, name, label = 'Method', methods, value, onChange, children }: MethodFieldProps){
    const items = [{ value: null, label: 'Choose a method' }, ...methods.map((method) => ({ value: method.key, label: method.name }))]
    // It can be switched off or deleted while the form is open
    const chosen = items.some((item) => item.value === value) ? value : null

    return(
        <div className='grid content-start gap-2'>
            <Label htmlFor={id}>{label}</Label>
            <Select name={name} items={items} value={chosen} onValueChange={(method) => method && onChange(method)}>
                <SelectTrigger id={id} className='w-full min-w-0'>
                    <SelectValue/>
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
                        {methods.map((method) => <SelectItem key={method.key} value={method.key}>{method.name}</SelectItem>)}
                    </SelectGroup>
                </SelectContent>
            </Select>
            {children}
        </div>
    )
}
