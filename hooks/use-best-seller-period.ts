import { useSyncExternalStore } from 'react'
import { bestSellerPeriodNames, defaultBestSellerPeriod, type BestSellerPeriod } from '@/app/lib/dashboard-figures'

// Kept on this device, so changing it doesn't change the dashboard of others
const storageKey = 'best-seller-period'

const listeners = new Set<() => void>()
// For when the browser doesn't allow storing anything. Then it is back to the default after a reload.
let chosen: BestSellerPeriod | null = null

function readPeriod(): BestSellerPeriod {
    try {
        const saved = localStorage.getItem(storageKey)
        return bestSellerPeriodNames.find((name) => name === saved) ?? chosen ?? defaultBestSellerPeriod
    } catch {
        return chosen ?? defaultBestSellerPeriod
    }
}

function savePeriod(period: BestSellerPeriod){
    chosen = period
    try {
        localStorage.setItem(storageKey, period)
    } catch {
        // It is still in chosen
    }
    listeners.forEach((onChange) => onChange())
}

function subscribe(onChange: () => void){
    listeners.add(onChange)
    // When it was changed in another tab
    window.addEventListener('storage', onChange)
    return () => {
        listeners.delete(onChange)
        window.removeEventListener('storage', onChange)
    }
}

export const useBestSellerPeriod = () => [useSyncExternalStore(subscribe, readPeriod, () => defaultBestSellerPeriod), savePeriod] as const
