import type { ReactNode } from 'react'
import { TableCell, TableRow } from '@/components/ui/table'

// Shown in a table when a search or filter leaves no rows
export default function TableEmptyRow({ colSpan, children }: { colSpan: number, children: ReactNode }){
    return(
        <TableRow>
            <TableCell colSpan={colSpan} className='h-24 text-center text-muted-foreground'>{children}</TableCell>
        </TableRow>
    )
}
