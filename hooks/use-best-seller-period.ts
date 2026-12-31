import { useSyncExternalStore } from 'react'
import { bestSellerPeriodNames, defaultBestSellerPeriod, type BestSellerPeriod } from '@/app/lib/dashboard-figures'

// Kept on this device, so changing it doesn't change the dashboard of others
const storageKey = 'best-seller-period'

const listeners = new Set<() => void>()
// Only what couldn't be stored, because the browser doesn't allow it. Then it is gone after a reload.
let chosen: BestSellerPeriod | null = null

function readPeriod(): BestSellerPeriod {
    try {
        const saved = localStorage.getItem(storageKey)
        return chosen ?? bestSellerPeriodNames.find((name) => name === saved) ?? defaultBestSellerPeriod
    } catch {
        return chosen ?? defaultBestSellerPeriod
    }
}

function savePeriod(period: BestSellerPeriod){
    try {
        localStorage.setItem(storageKey, period)
        chosen = null
    } catch {
        chosen = period
    }
    listeners.forEach((onChange) => onChange())
}

function subscribe(onChange: () => void){
    // When it was changed in another tab. That is newer than what couldn't be stored here.
    const handleStorage = (event: StorageEvent) => {
        if(event.key !== storageKey && event.key !== null) return
        chosen = null
        onChange()
    }
    listeners.add(onChange)
    window.addEventListener('storage', handleStorage)
    return () => {
        listeners.delete(onChange)
        window.removeEventListener('storage', handleStorage)
    }
}

export const useBestSellerPeriod = () => [useSyncExternalStore(subscribe, readPeriod, () => defaultBestSellerPeriod), savePeriod] as const
