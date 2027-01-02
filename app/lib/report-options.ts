import { endOfMonth, format, isValid, parseISO, subMonths } from 'date-fns'

export const reportRoute = '/report'

const lineGroups = {
    item: { label: 'Item' },
    category: { label: 'Category' },
    day: { label: 'Day' },
    month: { label: 'Month' }
}

const expenseGroups = {
    category: { label: 'Category' },
    day: { label: 'Day' },
    month: { label: 'Month' }
}

const historyGroups = {
    item: { label: 'Item' },
    entry: { label: 'Every entry' }
}

export type LineGroup = keyof typeof lineGroups
export type ExpenseGroup = keyof typeof expenseGroups
export type HistoryGroup = keyof typeof historyGroups

// The keys are in the address of a report, so renaming one breaks bookmarks. The first group is the default.
export const reports = {
    sales: { label: 'Sales', groups: lineGroups, emptyMessage: 'Nothing was sold with these filters.' },
    purchases: { label: 'Purchases', groups: lineGroups, emptyMessage: 'Nothing was received with these filters.' },
    // Only for those who can see every expense
    expenses: { label: 'Expenses', groups: expenseGroups, emptyMessage: 'Nothing was spent with these filters.' },
    value: { label: 'Stock value', groups: null, emptyMessage: 'There was no stock with these filters.' },
    history: { label: 'Stock history', groups: historyGroups, emptyMessage: 'There was no stock with these filters.' }
}

export type ReportName = keyof typeof reports

export const reportNames = Object.keys(reports) as ReportName[]

export const periods = {
    today: { label: 'Today' },
    month: { label: 'This month' },
    last_month: { label: 'Last month' },
    year: { label: 'This year' },
    all: { label: 'All time' },
    custom: { label: 'Custom' }
}

export type Period = keyof typeof periods

export const periodNames = Object.keys(periods) as Period[]

type SharedFilters = {
    report: ReportName
    // One of the groups of the report, empty when it has none
    group: string
    itemId: number | null
    // Null for all of them. Empty is the items without one. For expenses it is one of their own categories.
    category: string | null
    locationId: number | null
}

// What was chosen on the screen, as it is in the address. A period like this month moves along with today.
export type ReportFilters = SharedFilters & {
    period: Period
    // Only for a custom period, empty without a limit
    from: string
    to: string
    // The day of the stock value, empty for today
    date: string
}

// What the server needs to know. The days are filled in, because only the browser knows what day it is for the user.
export type ReportQuery = SharedFilters & { from: string | null, to: string | null }

// These read the address, where anything can be typed. What makes no sense counts as not chosen.
const findKey = <T extends string>(keys: T[], value: string | null) => keys.find((key) => key === value)
const parseId = (value: string | null) => value !== null && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null
// Postgres has no year 0
const parseDate = (value: string | null) => value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000') && isValid(parseISO(value)) ? value : ''

function parseShared(params: URLSearchParams): SharedFilters {
    const report = findKey(reportNames, params.get('report')) ?? 'sales'
    const groups = Object.keys(reports[report].groups ?? {})
    const category = params.get('category')
    return {
        report,
        group: findKey(groups, params.get('group')) ?? groups[0] ?? '',
        itemId: parseId(params.get('item')),
        // Postgres can't compare text with this character
        category: category?.includes('\0') ? null : category,
        locationId: parseId(params.get('location'))
    }
}

export const parseReportFilters = (params: URLSearchParams): ReportFilters => ({
    ...parseShared(params),
    period: findKey(periodNames, params.get('period')) ?? 'month',
    from: parseDate(params.get('from')),
    to: parseDate(params.get('to')),
    date: parseDate(params.get('date'))
})

export const parseReportQuery = (params: URLSearchParams): ReportQuery => ({
    ...parseShared(params),
    from: parseDate(params.get('from')) || null,
    to: parseDate(params.get('to')) || null
})

const toDay = (date: Date) => format(date, 'yyyy-MM-dd')

// The first and last day of a period, empty without a limit
export function getPeriodDays({ period, from, to }: Pick<ReportFilters, 'period' | 'from' | 'to'>, today: string){
    const date = parseISO(today)
    if(period === 'today') return { from: today, to: today }
    if(period === 'month') return { from: `${today.slice(0, 7)}-01`, to: toDay(endOfMonth(date)) }
    if(period === 'last_month'){
        const last = endOfMonth(subMonths(date, 1))
        return { from: `${toDay(last).slice(0, 7)}-01`, to: toDay(last) }
    }
    if(period === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` }
    return period === 'all' ? { from: '', to: '' } : { from, to }
}

// The part of the address after ? for the list and the export of a report
export function toReportQuery(filters: ReportFilters, today: string){
    const { report, group, itemId, category, locationId } = filters
    const days = report === 'value' ? { from: '', to: filters.date || today } : getPeriodDays(filters, today)
    const params = new URLSearchParams({ report })
    if(group) params.set('group', group)
    if(days.from) params.set('from', days.from)
    if(days.to) params.set('to', days.to)
    if(itemId !== null) params.set('item', String(itemId))
    if(category !== null) params.set('category', category)
    if(locationId !== null) params.set('location', String(locationId))
    return params.toString()
}

export type ReportColumn = {
    label: string
    // How to show it. Amounts are in the currency of the company.
    type: 'text' | 'quantity' | 'amount'
}

export const isNumberColumn = (column: ReportColumn) => column.type !== 'text'
