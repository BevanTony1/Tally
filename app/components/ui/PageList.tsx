'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import IconSelect from './IconSelect'
import { updatePageIcon } from '@/app/actions/pages'
import { toPageIconName, type PageIconName } from '@/app/lib/page-icons'
import { pageTypes, toPageType } from '@/app/lib/page-types'

type PageItem = { id: number, name: string, route: string, icon: string, type: string, titleId: number, title: string }

const allTitles = 'all'

type PageListProps = {
    pages: PageItem[]
    titles: { id: number, name: string }[]
}

function PageRow({ page }: { page: PageItem }){
    const [icon, setIcon] = useOptimistic(toPageIconName(page.icon))
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (newIcon: PageIconName) => {
        startTransition(async () => {
            setIcon(newIcon)
            try {
                const result = await updatePageIcon(page.id, newIcon)
                setError(result.success ? null : result.message)
            } catch (error) {
                // Next.js redirects by throwing, for example when signed out
                unstable_rethrow(error)
                setError('Could not change the icon. Try again.')
            }
        })
    }

    return(
        <TableRow>
            <TableCell className='font-medium'>
                <Link href={page.route} className='hover:underline'>{page.name}</Link>
            </TableCell>
            <TableCell className='text-muted-foreground'>{page.route}</TableCell>
            <TableCell>{page.title}</TableCell>
            <TableCell>{pageTypes[toPageType(page.type)].label}</TableCell>
            <TableCell>
                <IconSelect
                  value={icon}
                  onValueChange={handleChange}
                  disabled={isPending}
                  className='w-36'
                  aria-label={`Icon for ${page.name}`}
                />
                {error && <p className='text-red-500 text-sm'>{error}</p>}
            </TableCell>
            <TableCell>
                <Button
                  size='sm'
                  variant='ghost'
                  nativeButton={false}
                  render={<Link href={`/page/${page.id}`}/>}
                  aria-label={`Settings for ${page.name}`}
                >
                    <Settings/>
                </Button>
            </TableCell>
        </TableRow>
    )
}

export default function PageList({ pages, titles }: PageListProps){
    const [titleFilter, setTitleFilter] = useState(allTitles)

    if(pages.length === 0){
        return <p>No pages yet. <Link href='/page/new' className='underline'>Create a page</Link>.</p>
    }

    const filterItems = [
        { value: allTitles, label: 'All titles' },
        ...titles.map((title) => ({ value: String(title.id), label: title.name }))
    ]
    const visiblePages = titleFilter === allTitles
        ? pages
        : pages.filter((page) => String(page.titleId) === titleFilter)

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex items-center gap-2'>
                <Label htmlFor='title-filter'>Title</Label>
                <Select items={filterItems} value={titleFilter} onValueChange={(value) => setTitleFilter(value ?? allTitles)}>
                    <SelectTrigger id='title-filter' className='w-48'>
                        <SelectValue/>
                    </SelectTrigger>
                    <SelectContent>
                        {filterItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className='rounded-lg border'>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Route</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead className='w-40'>Icon</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Settings</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visiblePages.map((page) => <PageRow key={page.id} page={page}/>)}
                        {visiblePages.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>No pages under this title.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}
