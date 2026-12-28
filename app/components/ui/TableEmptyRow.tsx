import type { ReactNode } from 'react'
import { TableCell, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

// Shown in a table when a search or filter leaves no rows
export default function TableEmptyRow({ colSpan, className, children }: { colSpan: number, className?: string, children: ReactNode }){
    return(
        <TableRow>
            <TableCell colSpan={colSpan} className={cn('h-24 text-center text-muted-foreground', className)}>{children}</TableCell>
        </TableRow>
    )
}
