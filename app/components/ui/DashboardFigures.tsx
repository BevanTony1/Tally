'use client'
import dynamic from 'next/dynamic'
import { useId, type ReactNode } from 'react'
import { format, parseISO } from 'date-fns'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAmounts } from './CurrencyProvider'
import { DashboardCard, DashboardCardContent, SectionError } from './DashboardCard'
import { DashboardSectionSkeleton } from './Skeletons'
import TableEmptyRow from './TableEmptyRow'
import { bestSellerCount, bestSellerPeriodNames, bestSellerPeriods, figures, type FigureName } from '@/app/lib/dashboard-figures'
import { bestSellersAddress, getLastDays, salesPerDayAddress, salesTodayAddress, stockValueAddress, toFigureQuery } from '@/app/lib/figure-reports'
import type { ReportListData } from '@/app/lib/list-data'
import { reportRoute } from '@/app/lib/report-options'
import { useBestSellerPeriod } from '@/hooks/use-best-seller-period'
import { listKeys, useList } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'
import { cn } from '@/lib/utils'

// Each figure loads by itself, so a slow one doesn't hold up the dashboard.

const SalesChart = dynamic(() => import('./SalesChart'), { ssr: false, loading: () => <Skeleton className='size-full'/> })

function useReport(address: string, today: string, rows: number, options?: { keepPreviousData: boolean }){
    const query = toFigureQuery(address, today, rows)
    return { ...useList<ReportListData>(listKeys.report(query), options), query }
}

const getTotal = ({ totals }: ReportListData, label: string) => totals.find((total) => total.label === label)?.value ?? null

// The cell of a row by the name of its column
const getCell = ({ columns }: ReportListData, row: ReportListData['rows'][number], label: string) => row[columns.findIndex((column) => column.label === label)] ?? null

const countSales = (sales: string) => `${sales} ${sales === '1' ? 'sale' : 'sales'}`

type ContentProps = { today: string, isCompact: boolean, title: string, height: number }

function SalesToday({ today, isCompact }: ContentProps){
    const showAmount = useAmounts()
    const day = useReport(salesTodayAddress, today, 1)
    const week = useReport(salesPerDayAddress(today), today, 7)
    const failed = [day, week].filter((report) => report.hasFailed)
    if(failed.length > 0) return <SectionError isLoading={failed.some((report) => report.isLoading)} onRetry={() => failed.forEach((report) => report.reload())}/>
    if(!day.data || !week.data) return <DashboardSectionSkeleton/>

    const weekData = week.data
    // Days without sales have no row
    const days = getLastDays(today, 7).map((date, index) => {
        const row = weekData.rows.find((row) => getCell(weekData, row, 'Day') === date)
        return { date, label: index === 6 ? 'Today' : format(parseISO(date), 'EEE'), amount: (row && getCell(weekData, row, 'Amount')) ?? '0.00', sales: (row && getCell(weekData, row, 'Sales')) ?? '0' }
    })
    const profit = getTotal(day.data, 'Profit')
    const unknown = getTotal(day.data, 'Without a known cost')

    return(
        <div className='relative flex h-full flex-col gap-3 px-(--card-spacing)'>
            <div className='grid gap-0.5 text-sm text-muted-foreground'>
                <p className='text-2xl font-semibold text-foreground'>{showAmount(getTotal(day.data, 'Amount') ?? '0.00')}</p>
                <p>{countSales(getTotal(day.data, 'Sales') ?? '0')}{profit !== null && ` · Profit ${showAmount(profit)}`}</p>
                <p>Yesterday {showAmount(days[5].amount)}</p>
                {unknown !== null && <p>{showAmount(unknown)} has no known cost, so it isn&apos;t in the profit.</p>}
            </div>
            {!isCompact && (
                <>
                    <div className='min-h-24 flex-1'><SalesChart days={days}/></div>
                    {/* The chart as text, for screen readers */}
                    <ul className='sr-only' aria-label='Sales of the last 7 days'>
                        {days.map((day) => <li key={day.date}>{`${day.date}: ${showAmount(day.amount)}, ${countSales(day.sales)}`}</li>)}
                    </ul>
                </>
            )}
        </div>
    )
}

const periodItems = bestSellerPeriodNames.map((name) => ({ value: name, label: bestSellerPeriods[name].label }))

function BestSellers({ today, isCompact }: ContentProps){
    const showAmount = useAmounts()
    const periodId = useId()
    const [period, setPeriod] = useBestSellerPeriod()
    const { data, hasError, isLoading, reload, query } = useReport(bestSellersAddress(period, today), today, bestSellerCount, { keepPreviousData: true })
    const isOld = data !== undefined && data.query !== query

    let content: ReactNode = <DashboardSectionSkeleton/>
    if(hasError && (!data || isOld)) content = <SectionError isLoading={isLoading} onRetry={reload}/>
    else if(data){
        // What came back more than it was sold didn't sell
        const rows = data.rows.filter((row) => Number(getCell(data, row, 'Amount')) > 0)
        content = (
            <div aria-busy={isOld} className={cn('relative transition-opacity', !isCompact && 'min-h-0 flex-1 *:data-[slot=table-container]:h-full *:data-[slot=table-container]:overflow-auto', isOld && 'opacity-50')}>
                <Table>
                    {/* The lowest sections only have room for an item */}
                    <TableHeader className={isCompact ? 'sr-only' : 'sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--border)]'}>
                        <TableRow>
                            <TableHead className='pl-(--card-spacing)'>Item</TableHead>
                            <TableHead className='text-right'>Sold</TableHead>
                            <TableHead className='pr-(--card-spacing) text-right'>Amount</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((row, index) => {
                            const name = getCell(data, row, 'Item') ?? ''
                            return(
                                // The rows have no id, and are never changed one by one
                                <TableRow key={index}>
                                    <TableCell className='w-full max-w-0 min-w-24 truncate pl-(--card-spacing) font-medium' title={name}>{name}</TableCell>
                                    <TableCell className='text-right tabular-nums'>{[getCell(data, row, 'Quantity'), getCell(data, row, 'Unit')].filter(Boolean).join(' ')}</TableCell>
                                    <TableCell className='pr-(--card-spacing) text-right tabular-nums'>{showAmount(getCell(data, row, 'Amount') ?? '0.00')}</TableCell>
                                </TableRow>
                            )
                        })}
                        {rows.length === 0 && <TableEmptyRow colSpan={3} className='h-16'>Nothing was sold in this period.</TableEmptyRow>}
                    </TableBody>
                </Table>
            </div>
        )
    }

    return(
        <div className={cn('flex flex-col gap-2', !isCompact && 'h-full')}>
            <div className='px-(--card-spacing)'>
                <Label htmlFor={periodId} className='sr-only'>Period</Label>
                <Select items={periodItems} value={period} onValueChange={(next) => next !== null && setPeriod(next)}>
                    <SelectTrigger id={periodId} size='sm' className='w-36'>
                        <SelectValue/>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            {periodItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                        </SelectGroup>
                    </SelectContent>
                </Select>
            </div>
            {content}
        </div>
    )
}

function StockValue({ today }: ContentProps){
    const showAmount = useAmounts()
    const { data, hasFailed, isLoading, reload } = useReport(stockValueAddress, today, 1)
    if(hasFailed) return <SectionError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <DashboardSectionSkeleton/>
    if(data.rowCount === 0) return <p className='px-(--card-spacing) text-muted-foreground'>There is no stock yet.</p>

    // Items the values leave out
    const leftOut = [{ label: 'Items without a cost', name: 'cost' }, { label: 'Items without a price', name: 'price' }].flatMap(({ label, name }) => {
        const count = getTotal(data, label)
        return count === null ? [] : [`${count} ${count === '1' ? 'item has' : 'items have'} no ${name}, so ${count === '1' ? 'it isn\'t' : 'they aren\'t'} in the value at ${name}.`]
    })
    return(
        <div className='grid gap-3 px-(--card-spacing) text-sm text-muted-foreground'>
            <dl className='flex flex-wrap gap-x-8 gap-y-2'>
                {[['Value at cost', 'At cost'], ['Value at price', 'At price']].map(([label, name]) => (
                    <div key={label} className='grid gap-0.5'>
                        <dt>{name}</dt>
                        <dd className='text-2xl font-semibold text-foreground'>{showAmount(getTotal(data, label) ?? '0.00')}</dd>
                    </div>
                ))}
            </dl>
            {leftOut.length > 0 && <div className='grid gap-0.5'>{leftOut.map((text) => <p key={text}>{text}</p>)}</div>}
        </div>
    )
}

const OpenOrders = ({ title, height }: ContentProps) => <DashboardCardContent listKey={listKeys.openOrders} route={figures.open_orders.route} title={title} height={height}/>

const OrdersToApprove = ({ title, height }: ContentProps) => <DashboardCardContent listKey={listKeys.ordersToApprove} route={figures.orders_to_approve.route} title={title} height={height}/>

const BillsToPay = ({ today, title, height }: ContentProps) => <DashboardCardContent listKey={listKeys.billsToPay(today)} route={figures.bills_to_pay.route} title={title} height={height}/>

const contents = { sales_today: SalesToday, best_sellers: BestSellers, open_orders: OpenOrders, orders_to_approve: OrdersToApprove, bills_to_pay: BillsToPay, stock_value: StockValue }

type DashboardFigureProps = {
    figure: FigureName
    title: string
    height: number
    className?: string
}

export default function DashboardFigure({ figure, title, height, className }: DashboardFigureProps){
    const today = useToday()
    const [period] = useBestSellerPeriod()
    const Content = contents[figure]
    const routes: Record<FigureName, string> = {
        sales_today: `${reportRoute}?${salesTodayAddress}`,
        best_sellers: today === null ? reportRoute : `${reportRoute}?${bestSellersAddress(period, today)}`,
        open_orders: figures.open_orders.route,
        orders_to_approve: figures.orders_to_approve.route,
        bills_to_pay: figures.bills_to_pay.route,
        stock_value: `${reportRoute}?${stockValueAddress}`
    }
    return(
        <DashboardCard title={title} route={routes[figure]} className={className}>
            {today === null ? <DashboardSectionSkeleton/> : <Content today={today} isCompact={height === 1} title={title} height={height}/>}
        </DashboardCard>
    )
}
