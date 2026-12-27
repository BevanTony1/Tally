import 'server-only'
import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'

export type ToastMessage = { id: string, message: string }

const cookieName = 'toast'

// Shows a toast once the action is done, also when it redirects. Only works in actions.
export async function setToast(message: string){
    const cookieStore = await cookies()
    // The browser removes it once it was shown
    cookieStore.set(cookieName, JSON.stringify({ id: randomUUID(), message }), { path: '/', maxAge: 30, sameSite: 'lax' })
}

export async function getToast(): Promise<ToastMessage | null> {
    const value = (await cookies()).get(cookieName)?.value
    if(!value) return null
    try {
        const { id, message } = JSON.parse(value)
        return typeof id === 'string' && typeof message === 'string' ? { id, message } : null
    } catch {
        return null
    }
}
