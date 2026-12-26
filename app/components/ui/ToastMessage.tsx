'use client'
import { useEffect } from 'react'
import { toast } from 'sonner'
import type { ToastMessage as Message } from '@/app/lib/toast'

// Shows what an action left with setToast
export default function ToastMessage({ message }: { message: Message | null }){
    const id = message?.id
    const text = message?.message

    useEffect(() => {
        if(!id || !text) return
        // The id keeps the same message from showing twice
        toast.success(text, { id })
        document.cookie = 'toast=; path=/; max-age=0'
    }, [id, text])

    return null
}
