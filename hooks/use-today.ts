import { useSyncExternalStore } from 'react'

// Checks every minute, so a list that stays open notices the next day
function subscribe(onChange: () => void){
    const timer = setInterval(onChange, 60_000)
    return () => clearInterval(timer)
}

function getToday(){
    const now = new Date()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${now.getFullYear()}-${month}-${day}`
}

// Today in the user's time zone, like 2026-12-28. The server doesn't know the time zone, so there it is null.
export const useToday = () => useSyncExternalStore(subscribe, getToday, () => null)
