'use client'
import useSWR, { mutate } from 'swr'

// The lists stay in memory until the page is reloaded. Opening one again shows the last copy, and updates it in the background.
export const listKeys = {
    dashboard: '/api/lists/dashboard',
    dashboardSection: (pageId: number) => `/api/lists/dashboard-section?page=${pageId}`,
    todos: '/api/lists/todos',
    items: '/api/lists/items',
    stock: '/api/lists/stock',
    report: (query: string) => `/api/lists/report?${query}`,
    reportOptions: '/api/lists/report-options',
    lowStock: '/api/lists/low-stock',
    locations: '/api/lists/locations',
    paymentMethods: '/api/lists/payment-methods',
    transfers: '/api/lists/transfers',
    counts: '/api/lists/counts',
    count: (countId: number) => `/api/lists/count?id=${countId}`,
    suppliers: '/api/lists/suppliers',
    purchases: '/api/lists/purchases',
    openOrders: '/api/lists/open-orders',
    ordersToApprove: '/api/lists/orders-to-approve',
    receipts: '/api/lists/receipts',
    bills: '/api/lists/bills',
    billsToPay: (today: string) => `/api/lists/bills-to-pay?today=${today}`,
    expenses: '/api/lists/expenses',
    customers: '/api/lists/customers',
    pos: '/api/lists/pos',
    sales: '/api/lists/sales',
    invoices: '/api/lists/invoices',
    returns: '/api/lists/returns',
    shifts: '/api/lists/shifts',
    pages: '/api/lists/pages',
    help: '/api/lists/help',
    entries: (path: string, pageNumber: number) => `/api/lists/entries?${new URLSearchParams({ path, page: String(pageNumber) })}`
}

// Goes up when the lists are cleared, to tell which requests are from before
let generation = 0

async function fetchList(key: string){
    const startedIn = generation
    const response = await fetch(key)
    if(response.status === 401 || response.status === 403){
        // Someone else may have signed in since, so this answer is not about them. SWR forgot this request already.
        if(startedIn !== generation) return new Promise<never>(() => {})
        // Loads a whole new page, so the lists in memory are gone too
        window.location.assign(response.status === 401 ? '/api/session/expired' : '/dashboard')
        // Keeps what is on screen until then
        return new Promise<never>(() => {})
    }
    if(!response.ok) throw new Error('Could not load the list')
    return response.json()
}

// With keepPreviousData, data can be of the key before until the new one is loaded. hasError is about the new one.
export function useList<T>(key: string, { keepPreviousData = false } = {}){
    const { data, error, isValidating, mutate: reload } = useSWR<T, Error>(key, fetchList, { keepPreviousData })
    // With a copy on screen, a failed update doesn't matter
    return { data, hasFailed: data === undefined && error !== undefined, hasError: error !== undefined, isLoading: isValidating, reload: () => { void reload() } }
}

// Forgets every list, so none of them shows what it was before a save
// Forms call it in onSubmit. Wrapping their action instead would break them without JavaScript.
export const clearLists = () => {
    generation++
    void mutate(() => true, undefined)
}

// The same from inside a list, which stays on screen
export const clearOtherLists = (key: string) => { void mutate((otherKey) => otherKey !== key, undefined) }

// The same for signing out, when a list that is still on screen can't be loaded again
export const forgetLists = () => {
    generation++
    void mutate(() => true, undefined, { revalidate: false })
}

// Loads the lists on screen again, and keeps showing them meanwhile
export const refreshLists = () => mutate(() => true)

// After a change inside a list. Wait for it in the transition, or the change disappears until the list is loaded.
// change puts what was saved in the copy, so it also stays when loading the list fails.
export async function refreshList<T>(key: string, change?: (data: T) => T){
    clearOtherLists(key)
    if(change) await mutate<T>(key, (data) => data && change(data), { revalidate: false })
    await mutate(key)
}

// The same for a long list where every row saves by itself. What was saved comes back from the server, so it isn't loaded again.
export async function changeList<T>(key: string, change: (data: T) => T){
    clearOtherLists(key)
    await mutate<T>(key, (data) => data && change(data), { revalidate: false })
}
