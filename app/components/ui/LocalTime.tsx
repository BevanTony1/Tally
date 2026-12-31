'use client'
import { useSyncExternalStore } from 'react'
import { formatDateTime } from '@/app/lib/date-time'

const subscribe = () => () => {}

// A moment in the time zone of the user. The server doesn't know that one, so without JavaScript it is in UTC.
export default function LocalTime({ value }: { value: string }){
    const text = useSyncExternalStore(subscribe, () => formatDateTime(value), () => `${value.slice(0, 10)} ${value.slice(11, 16)} UTC`)
    return <time dateTime={value} className='tabular-nums'>{text}</time>
}
