import { useSyncExternalStore } from 'react'
import { themeStorageKey, toTheme, type Theme } from '@/app/lib/theme'

// The data-theme attribute on <html> holds the current theme
const getTheme = () => toTheme(document.documentElement.dataset.theme)

function applyTheme(theme: Theme){
    if(theme === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
}

function subscribe(onChange: () => void){
    const observer = new MutationObserver(onChange)
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
}

export function changeTheme(theme: Theme){
    applyTheme(theme)
    try {
        if(theme === 'system') localStorage.removeItem(themeStorageKey)
        else localStorage.setItem(themeStorageKey, theme)
    } catch {
        // Storage can be blocked, then the theme lasts until the page is reloaded
    }
}

export const useTheme = () => useSyncExternalStore(subscribe, getTheme, () => 'system' as const)
