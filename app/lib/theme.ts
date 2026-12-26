export const themeNames = ['light', 'dark', 'system'] as const
export type Theme = typeof themeNames[number]

export const themeStorageKey = 'theme'

export const toTheme = (name: string | null | undefined): Theme => themeNames.find((theme) => theme === name) ?? 'system'

// Runs before the page is painted, so a saved theme doesn't flash in late.
// Without data-theme, globals.css follows the system.
export const themeScript = `try{var t=localStorage.getItem("${themeStorageKey}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`
