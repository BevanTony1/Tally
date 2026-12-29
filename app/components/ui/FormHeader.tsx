import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'

type FormHeaderProps = {
    title: string
    // 2 for another form further down the screen
    level?: 1 | 2
    description?: ReactNode
    // Whether something saved was changed, but not saved yet
    isUpdated?: boolean
    // The form's buttons, shown at the top right
    children: ReactNode
}

export default function FormHeader({ title, level = 1, description, isUpdated, children }: FormHeaderProps){
    const Heading = level === 1 ? 'h1' : 'h2'

    return(
        <div className='flex flex-wrap items-start justify-between gap-4'>
            <div className='grid min-w-0 flex-1 basis-40 gap-1'>
                <div className='flex min-w-0 items-center gap-2'>
                    <Heading className='min-w-0 font-heading font-medium wrap-break-word'>{title}</Heading>
                    {isUpdated && <Badge variant='orange'>Updated</Badge>}
                </div>
                {description && <div className='text-sm text-muted-foreground'>{description}</div>}
            </div>
            <div className='ml-auto flex flex-wrap justify-end gap-2'>{children}</div>
        </div>
    )
}
