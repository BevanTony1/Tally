import { format, parseISO, subDays } from 'date-fns'
import type { BestSellerPeriod } from './dashboard-figures'
import { parseReportFilters, toReportQuery } from './report-options'

// Which report each figure of the dashboard is about, as the part of the address after ? on the Reports page.
// A figure asks for exactly what the report shows at that address, so both always have the same numbers.

// The last days up to today, with the oldest first
export const getLastDays = (today: string, count: number) => Array.from({ length: count }, (_, index) => format(subDays(parseISO(today), count - 1 - index), 'yyyy-MM-dd'))

const lastDays = (today: string, count: number) => `period=custom&from=${getLastDays(today, count)[0]}&to=${today}`

export const salesTodayAddress = 'report=sales&period=today'

export const salesPerDayAddress = (today: string) => `report=sales&group=day&${lastDays(today, 7)}`

export const stockValueAddress = 'report=value'

export function bestSellersAddress(period: BestSellerPeriod, today: string){
    const days = period === 'last_7' ? lastDays(today, 7) : period === 'last_30' ? lastDays(today, 30) : `period=${period}`
    return `report=sales&group=item&${days}`
}

// What to ask the server for. rows is how many rows are needed, at least 1. The totals are about all of them anyway.
export const toFigureQuery = (address: string, today: string, rows: number) => `${toReportQuery(parseReportFilters(new URLSearchParams(address)), today)}&rows=${rows}`
