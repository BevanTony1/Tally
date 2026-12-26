'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { RiSearchLine } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { pageIcons, toPageIconName } from '@/app/lib/page-icons'

type PageSearchProps = {
    groups: { id: number, section: string, pages: { id: number, name: string, route: string, icon: string }[] }[]
}

const subscribe = () => () => {}
const getShortcut = () => /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'

export default function PageSearch({ groups }: PageSearchProps){
    const router = useRouter()
    const [open, setOpen] = useState(false)
    // The server doesn't know which keyboard the user has
    const shortcut = useSyncExternalStore(subscribe, getShortcut, () => '')

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if(event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return
            event.preventDefault()
            setOpen((open) => !open)
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    const handleSelect = (route: string) => {
        setOpen(false)
        router.push(route)
    }

    return(
        <>
            <Button size='sm' variant='outline' onClick={() => setOpen(true)} aria-label='Search pages' className='text-muted-foreground'>
                <RiSearchLine/>
                <span className='hidden sm:inline'>Search pages</span>
                <kbd className='hidden min-w-6 font-sans text-xs sm:inline'>{shortcut}</kbd>
            </Button>
            <CommandDialog open={open} onOpenChange={setOpen} title='Search pages' description='Search for a page to open'>
                <Command>
                    <CommandInput placeholder='Search pages...'/>
                    <CommandList>
                        <CommandEmpty>No pages found.</CommandEmpty>
                        {groups.filter((group) => group.pages.length > 0).map((group) => (
                            <CommandGroup key={group.id} heading={group.section}>
                                {group.pages.map((page) => {
                                    const { Icon } = pageIcons[toPageIconName(page.icon)]
                                    return(
                                        // The keywords let users find a page by its route or section too
                                        <CommandItem key={page.id} value={page.name} keywords={[page.route, group.section]} onSelect={() => handleSelect(page.route)}>
                                            <Icon/>
                                            <span className='truncate'>{page.name}</span>
                                            <span className='truncate text-xs text-muted-foreground'>{page.route}</span>
                                        </CommandItem>
                                    )
                                })}
                            </CommandGroup>
                        ))}
                    </CommandList>
                </Command>
            </CommandDialog>
        </>
    )
}
