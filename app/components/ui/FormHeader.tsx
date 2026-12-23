import type { ReactNode } from 'react'

type FormHeaderProps = {
    title: string
    description?: ReactNode
    // The form's buttons, shown at the top right
    children: ReactNode
}

export default function FormHeader({ title, description, children }: FormHeaderProps){
    return(
        <div className='flex flex-wrap items-start justify-between gap-4'>
            <div className='grid min-w-0 flex-1 basis-40 gap-1'>
                <h1 className='font-medium'>{title}</h1>
                {description && <div className='text-sm text-muted-foreground'>{description}</div>}
            </div>
            <div className='ml-auto flex flex-wrap justify-end gap-2'>{children}</div>
        </div>
    )
}
