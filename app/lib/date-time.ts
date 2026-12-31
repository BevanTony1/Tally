// A moment on the clock of this device, like 2026-12-31 08:05. On the server that is the clock of the server, so use LocalTime for what it renders.
export function formatDateTime(iso: string){
    const time = new Date(iso)
    const [month, day, hours, minutes] = [time.getMonth() + 1, time.getDate(), time.getHours(), time.getMinutes()].map((part) => String(part).padStart(2, '0'))
    return `${time.getFullYear()}-${month}-${day} ${hours}:${minutes}`
}
