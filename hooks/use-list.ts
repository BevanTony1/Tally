'use client'
import useSWR, { mutate } from 'swr'

// The lists stay in memory until the page is reloaded. Opening one again shows the last copy, and updates it in the background.
export const listKeys = {
    dashboard: '/api/lists/dashboard',
    todos: '/api/lists/todos',
    pages: '/api/lists/pages',
    entries: (path: string, pageNumber: number) => `/api/lists/entries?${new URLSearchParams({ path, page: String(pageNumber) })}`
}

async function fetchList(key: string){
    const response = await fetch(key)
    if(response.status === 401 || response.status === 403){
        // Loads a whole new page, so the lists in memory are gone too
        window.location.assign(response.status === 401 ? '/api/session/expired' : '/dashboard')
        // Keeps what is on screen until then
        return new Promise<never>(() => {})
    }
    if(!response.ok) throw new Error('Could not load the list')
    return response.json()
}

export function useList<T>(key: string){
    const { data, error, isValidating, mutate: reload } = useSWR<T, Error>(key, fetchList)
    // With a copy on screen, a failed update doesn't matter
    return { data, hasFailed: data === undefined && error !== undefined, isLoading: isValidating, reload: () => { void reload() } }
}

// Forgets every list, so none of them shows what it was before a save
// Forms call it in onSubmit. Wrapping their action instead would break them without JavaScript.
export const clearLists = () => { void mutate(() => true, undefined) }

// The same for signing out, when a list that is still on screen can't be loaded again
export const forgetLists = () => { void mutate(() => true, undefined, { revalidate: false }) }

// Loads the lists on screen again, and keeps showing them meanwhile
export const refreshLists = () => mutate(() => true)

// After a change inside a list. Wait for it in the transition, or the change disappears until the list is loaded.
export async function refreshList(key: string){
    void mutate((otherKey) => otherKey !== key, undefined)
    await mutate(key)
}
