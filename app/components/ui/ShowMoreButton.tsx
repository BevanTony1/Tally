'use client'
import { Button } from '@/components/ui/button'
import { countStep } from '@/app/lib/count-options'

// Below a table that only shows the first rows, so a long one doesn't get slow
export default function ShowMoreButton({ total, limit, onChange }: { total: number, limit: number, onChange: (limit: number) => void }){
    if(total <= limit) return null
    return(
        <div className='flex flex-wrap items-center gap-3 text-sm text-muted-foreground'>
            <p>Showing {limit} of {total} items.</p>
            <Button type='button' size='sm' variant='outline' onClick={() => onChange(limit + countStep)}>Show more</Button>
        </div>
    )
}
