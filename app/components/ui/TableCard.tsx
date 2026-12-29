import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

// The card a list's table is in. The outer columns line up with the padding of other cards.
export default function TableCard({ children }: { children: ReactNode }){
    return <Card className='gap-0 py-0 [&_:is(td,th):first-child]:pl-(--card-spacing) [&_:is(td,th):last-child]:pr-(--card-spacing)'>{children}</Card>
}
