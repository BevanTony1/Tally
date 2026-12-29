import type { ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TableEmptyRow from './TableEmptyRow'
import type { SectionData } from '@/app/lib/dashboard-grid'
import { cn } from '@/lib/utils'

// The look of a section, for the dashboard itself and for the preview while editing

type DashboardCardProps = {
    title: string
    route: string
    className?: string
    children: ReactNode
}

export function DashboardCard({ title, route, className, children }: DashboardCardProps){
    return(
        <Card className={cn('gap-2 pb-0', className)}>
            <CardHeader>
                <CardTitle className='min-w-0 truncate' title={title}>{title}</CardTitle>
                <CardAction>
                    <Button size='sm' variant='ghost' nativeButton={false} render={<Link href={route}/>} aria-label={`Open ${title}`}>Open</Button>
                </CardAction>
            </CardHeader>
            {/* The table scrolls by itself, so its header stays in view */}
            <div className='min-h-0 flex-1 overflow-y-auto *:data-[slot=table-container]:h-full *:data-[slot=table-container]:overflow-auto'>{children}</div>
        </Card>
    )
}

export function DashboardCardContent({ data, route }: { data: SectionData, route: string }){
    if(data.columns.length === 0) return <CardContent className='text-muted-foreground'>This page has nothing to show yet.</CardContent>

    return(
        // Two columns fit in the narrowest section, more of them scroll sideways
        <Table className={cn(data.columns.length <= 2 && 'table-fixed')}>
            <TableHeader className='sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--border)]'>
                <TableRow>
                    {data.columns.map((column) => <TableHead key={column.key} className='first:pl-(--card-spacing) last:pr-(--card-spacing)'>{column.label}</TableHead>)}
                </TableRow>
            </TableHeader>
            <TableBody>
                {data.rows.map((row) => (
                    <TableRow key={row.id} className={cn(row.closedAs && 'text-muted-foreground line-through')}>
                        {row.cells.map((text, index) => (
                            <TableCell key={data.columns[index].key} className='max-w-48 truncate first:pl-(--card-spacing) last:pr-(--card-spacing)'>
                                {/* Without a value there would be nothing to click */}
                                {index === 0 ? <Link href={`${route}/${row.id}`} className='font-medium hover:underline'>{text || `#${row.id}`}{row.closedAs && <span className='sr-only'> ({row.closedAs})</span>}</Link> : text}
                            </TableCell>
                        ))}
                    </TableRow>
                ))}
                {data.hasMore && (
                    <TableRow>
                        <TableCell colSpan={data.columns.length} className='text-center'>
                            <Link href={route} className='text-muted-foreground hover:underline'>Show all</Link>
                        </TableCell>
                    </TableRow>
                )}
                {data.rows.length === 0 && <TableEmptyRow colSpan={data.columns.length} className='h-16'>{data.emptyMessage}</TableEmptyRow>}
            </TableBody>
        </Table>
    )
}
