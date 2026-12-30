// Where this device sells. Kept for everyone who uses it, because the device stays in the store.
const storageKey = 'pos-location'

export function readPosLocation(): number | null {
    try {
        const id = Number(localStorage.getItem(storageKey))
        return Number.isInteger(id) && id > 0 ? id : null
    } catch {
        return null
    }
}

export function savePosLocation(locationId: number){
    try {
        localStorage.setItem(storageKey, String(locationId))
    } catch {
        // The browser doesn't allow storing anything. Then it has to be chosen again after a reload.
    }
}
