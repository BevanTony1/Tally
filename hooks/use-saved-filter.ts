'use client'
import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
// Read from the device once, and kept here after that. So another tab can show the same list with other filters,
// and the filters still work when the browser doesn't allow storing them.
const filters = new Map<string, string | null>()

// Each user has their own, because several can use the same device
const storageKey = (userId: number, name: string) => `filter-${userId}-${name}`

function readFilter(key: string){
    const known = filters.get(key)
    if(known !== undefined) return known
    let saved: string | null = null
    try {
        saved = localStorage.getItem(key)
    } catch {
        // The browser doesn't allow storing anything
    }
    filters.set(key, saved)
    return saved
}

function saveFilter(key: string, value: string | null){
    filters.set(key, value)
    try {
        if(value === null) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
    } catch {
        // Then it is gone after a reload
    }
    listeners.forEach((onChange) => onChange())
}

function subscribe(onChange: () => void){
    listeners.add(onChange)
    return () => { listeners.delete(onChange) }
}

// A filter of a list that is still there when the user comes back. Name has to be unique for each filter.
// What was saved can be gone from the values, like a deleted section. Then it is the fallback, which also counts as no filter.
export function useSavedFilter<T extends string>(userId: number, name: string, values: readonly T[], fallback: T){
    const key = storageKey(userId, name)
    const saved = useSyncExternalStore(subscribe, () => readFilter(key), () => null)
    const setValue = (value: T | null) => saveFilter(key, value === fallback ? null : value)
    return [values.find((value) => value === saved) ?? fallback, setValue] as const
}
