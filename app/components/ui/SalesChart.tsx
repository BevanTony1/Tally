'use client'
import { Bar, BarChart, Cell, ReferenceLine, XAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { useAmounts } from './CurrencyProvider'

export type SalesDay = { date: string, label: string, amount: string, sales: string }

// The sales of the last days, with the last one standing out. In its own file, because the chart library is large and only loaded when it is needed.
export default function SalesChart({ days }: { days: SalesDay[] }){
    const showAmount = useAmounts()
    // Only for how high the bars are. What is shown is the text, because numbers can't hold every amount exactly.
    const data = days.map((day) => ({ ...day, value: Number(day.amount) }))
    return(
        <ChartContainer config={{ value: { label: 'Sales' } }} className='aspect-auto h-full w-full'>
            <BarChart data={data} accessibilityLayer margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                <XAxis dataKey='label' tickLine={false} axisLine={false} tickMargin={6} height={24} interval={0} tick={{ fill: 'var(--muted-foreground)' }}/>
                {/* More can come back on a day than was sold, so bars can go down too */}
                <ReferenceLine y={0} stroke='var(--border)'/>
                <ChartTooltip
                  content={<ChartTooltipContent
                    hideIndicator
                    labelFormatter={(_, [bar]) => (bar?.payload as SalesDay | undefined)?.date}
                    formatter={(_value, _name, _item, _index, payload) => {
                        const day = payload as unknown as SalesDay
                        return <span className='tabular-nums'>{showAmount(day.amount)} <span className='text-muted-foreground'>{`${day.sales} ${day.sales === '1' ? 'sale' : 'sales'}`}</span></span>
                    }}
                  />}
                />
                <Bar dataKey='value' maxBarSize={24} radius={[4, 4, 0, 0]}>
                    {data.map((day, index) => <Cell key={day.date} fill={index === data.length - 1 ? 'var(--sidebar-primary)' : 'var(--chart-2)'}/>)}
                </Bar>
            </BarChart>
        </ChartContainer>
    )
}
