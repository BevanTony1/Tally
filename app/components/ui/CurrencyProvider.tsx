'use client'
import { createContext, use, useCallback, useContext, type ReactNode } from 'react'
import { formatAmount } from '@/app/lib/amounts'
import type { Currency } from '@/app/lib/company-options'

const CurrencyContext = createContext<Promise<Currency> | null>(null)

// Passes the currency to every screen. The layout doesn't wait for it, so it stays static.
export default function CurrencyProvider({ currency, children }: { currency: Promise<Currency>, children: ReactNode }){
    return <CurrencyContext value={currency}>{children}</CurrencyContext>
}

// Gives a function that shows an amount like ₱1,234.50. Waits for the currency, so use it below a Suspense.
export function useAmounts(){
    const promise = useContext(CurrencyContext)
    if(!promise) throw new Error('useAmounts only works below CurrencyProvider')
    const currency = use(promise)
    return useCallback((amount: string) => formatAmount(amount, currency), [currency])
}
