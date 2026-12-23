import type { ComponentType } from 'react'
import Link from 'next/link'
import { PlusIcon } from '@/components/icons/lucide-plus'
import { Button } from '@/components/ui/button'

type CreateNewButtonProps = {
    label?: string
    Icon?: ComponentType<{ className?: string }>
    href?: string
}

export default function CreateNewButton({
    label,
    Icon = PlusIcon,
    href
}: CreateNewButtonProps){
    return(
        <Button
          size={'sm'}
          variant={'outline'}
          aria-label={label ?? 'Create new'}
          {...(href && { render: <Link href={href}/>, nativeButton: false })}
        >
            <Icon /> {label}
        </Button>
    )
}
