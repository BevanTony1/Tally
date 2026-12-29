import { TableCell, TableHead } from '@/components/ui/table'

// The first column of every list: where a row is in what the table shows now, so it changes with sorting and searching

export function TableIndexHead(){
    return <TableHead className='w-12'>No.</TableHead>
}

export function TableIndexCell({ index }: { index: number }){
    return <TableCell className='text-muted-foreground tabular-nums'>{index + 1}</TableCell>
}
