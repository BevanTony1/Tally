import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

// The card a form is in, together with its FormHeader
export default function FormCard({ children }: { children: ReactNode }){
    return <Card className='px-(--card-spacing)'>{children}</Card>
}
