'use client'
import { useRef, useState, type ChangeEvent } from 'react'
import { RiImageLine } from '@remixicon/react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { logoUrl } from '@/app/lib/company-options'
import { pngPrefix } from '@/app/lib/image-options'
import { shrinkImage } from '@/app/lib/shrink-image'

// The picture as it is, without cutting off its sides
export function ImagePreview({ value, label }: { value: string, label: string }){
    return(
        <Avatar className='size-16 rounded-lg after:rounded-lg'>
            {value && <AvatarImage src={value.startsWith(pngPrefix) ? value : logoUrl(value)} alt={label} className='rounded-lg object-contain'/>}
            <AvatarFallback className='rounded-lg'><RiImageLine aria-hidden className='size-6'/></AvatarFallback>
        </Avatar>
    )
}

type ImageFieldProps = {
    id: string
    name: string
    label: string
    // A new picture, the name of the saved one, or nothing
    value: string
    onChange: (value: string) => void
    // Tells the form to wait with saving while a new picture is being read
    onReading: (isReading: boolean) => void
}

export default function ImageField({ id, name, label, value, onChange, onReading }: ImageFieldProps){
    const inputRef = useRef<HTMLInputElement>(null)
    const [isReading, setIsReading] = useState(false)
    const [message, setMessage] = useState('')

    const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.target
        const file = input.files?.[0]
        if(!file) return
        setIsReading(true)
        onReading(true)
        setMessage('')
        try {
            onChange(await shrinkImage(file))
        } catch {
            setMessage('This file can\'t be used. Choose a PNG, JPG or WebP picture.')
        } finally {
            // So the same file can be chosen again
            input.value = ''
            setIsReading(false)
            onReading(false)
        }
    }

    return(
        <div className='grid gap-2'>
            <div className='flex items-center gap-3'>
                <ImagePreview key={value} value={value} label={label}/>
                {/* Only the smaller picture is sent, so the file itself has no name */}
                <input ref={inputRef} type='file' accept='image/png,image/jpeg,image/webp' tabIndex={-1} aria-hidden className='hidden' onChange={handleFile}/>
                <input type='hidden' name={name} value={value}/>
                <Button id={id} type='button' variant='outline' disabled={isReading} onClick={() => inputRef.current?.click()}>{isReading ? 'Reading...' : value ? 'Replace' : 'Choose picture'}</Button>
                {value && <Button type='button' variant='ghost' disabled={isReading} aria-label={`Remove ${label}`} onClick={() => { setMessage(''); onChange('') }}>Remove</Button>}
            </div>
            {message && <p role='alert' className='text-red-500 text-sm'>{message}</p>}
        </div>
    )
}
