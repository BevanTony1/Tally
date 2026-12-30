import type { PosItem } from '@/app/components/ui/PosItems'
import type { Checkout } from './sale-options'

// A checkout from right before it is sent until its outcome is on the screen. After reloading or leaving the page,
// the POS can then still find out whether it was sold, instead of selling it again under another key.
export type UnfinishedSale = { checkout: Checkout, items: PosItem[] }

// Each cashier has their own, because only the one who sent it can ask for the outcome
const storageKey = (userId: number) => `unfinished-sale-${userId}`

export function readUnfinishedSale(userId: number): UnfinishedSale | null {
    try {
        return JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? 'null')
    } catch {
        return null
    }
}

export function saveUnfinishedSale(userId: number, sale: UnfinishedSale | null){
    try {
        if(sale) sessionStorage.setItem(storageKey(userId), JSON.stringify(sale))
        else sessionStorage.removeItem(storageKey(userId))
    } catch {
        // The browser doesn't allow storing anything. Selling still works, it only isn't remembered after a reload.
    }
}
