import type { ComponentType } from 'react'
import Link from 'next/link'
import { RiAddLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'

type CreateNewButtonProps = {
    label?: string
    Icon?: ComponentType<{ className?: string }>
    href?: string
}

export default function CreateNewButton({
    label,
    Icon = RiAddLine,
    href
}: CreateNewButtonProps){
    return(
        <Button
          size={'sm'}
          variant={'default'}
          aria-label={label ?? 'Create new'}
          {...(href && { render: <Link href={href}/>, nativeButton: false })}
        >
            <Icon /> {label}
        </Button>
    )
}
