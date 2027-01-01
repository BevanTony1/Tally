'use client'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { useOptimistic, useState, useTransition } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RiSettings3Line } from '@remixicon/react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import IconSelect from './IconSelect'
import TableCard from './TableCard'
import TableEmptyRow from './TableEmptyRow'
import { TableIndexCell, TableIndexHead } from './TableIndex'
import TableSearch from './TableSearch'
import { updatePageIcon } from '@/app/actions/pages'
import type { PageListData } from '@/app/lib/list-data'
import { toPageIconName, type PageIconName } from '@/app/lib/page-icons'
import { pageTypes, toPageType } from '@/app/lib/page-types'
import { listKeys, refreshList } from '@/hooks/use-list'
import { useSavedFilter } from '@/hooks/use-saved-filter'
import { useTableSearch, type SearchColumn } from '@/hooks/use-table-search'

type PageItem = { id: number, name: string, route: string, icon: string, type: string, sectionId: number, section: string }

const allSections = 'all'

const searchColumns: SearchColumn<PageItem>[] = [
    { key: 'name', label: 'Name', getText: (page) => page.name },
    { key: 'route', label: 'Route', getText: (page) => page.route },
    { key: 'section', label: 'Section', getText: (page) => page.section },
    { key: 'type', label: 'Type', getText: (page) => pageTypes[toPageType(page.type)].label }
]

type PageListProps = {
    userId: number
    pages: PageItem[]
    sections: { id: number, name: string }[]
}

function PageRow({ page, index }: { page: PageItem, index: number }){
    const [icon, setIcon] = useOptimistic(toPageIconName(page.icon))
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const handleChange = (newIcon: PageIconName) => {
        startTransition(async () => {
            setIcon(newIcon)
            try {
                const result = await updatePageIcon(page.id, newIcon)
                await refreshList<PageListData>(listKeys.pages, (data) => result.success ? { ...data, pages: data.pages.map((item) => item.id === page.id ? { ...item, icon: newIcon } : item) } : data)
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
            <TableIndexCell index={index}/>
            <TableCell className='font-medium'>
                <Link href={page.route} className='hover:underline'>{page.name}</Link>
            </TableCell>
            <TableCell className='text-muted-foreground'>{page.route}</TableCell>
            <TableCell>{page.section}</TableCell>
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
                    <RiSettings3Line/>
                </Button>
            </TableCell>
        </TableRow>
    )
}

export default function PageList({ userId, pages, sections }: PageListProps){
    const filterItems = [
        { value: allSections, label: 'All sections' },
        ...sections.map((section) => ({ value: String(section.id), label: section.name }))
    ]
    const [sectionFilter, setSectionFilter] = useSavedFilter(userId, 'page-section', filterItems.map((item) => item.value), allSections)
    const sectionPages = sectionFilter === allSections
        ? pages
        : pages.filter((page) => String(page.sectionId) === sectionFilter)
    const { results: visiblePages, search } = useTableSearch(sectionPages, searchColumns)

    const emptyMessage = pages.length === 0 ? 'No pages yet.' : sectionPages.length === 0 ? 'No pages in this section.' : 'No pages match your search.'

    return(
        <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
                <TableSearch search={search} label='Search pages'/>
                <div className='flex items-center gap-2'>
                    <Label htmlFor='section-filter'>Section</Label>
                    <Select items={filterItems} value={sectionFilter} onValueChange={setSectionFilter}>
                        <SelectTrigger id='section-filter' className='w-48'>
                            <SelectValue/>
                        </SelectTrigger>
                        <SelectContent>
                            {filterItems.map((item) => (
                                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <TableCard>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableIndexHead/>
                            <TableHead>Name</TableHead>
                            <TableHead>Route</TableHead>
                            <TableHead>Section</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead className='w-40'>Icon</TableHead>
                            <TableHead className='w-12'><span className='sr-only'>Settings</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visiblePages.map((page, index) => <PageRow key={page.id} page={page} index={index}/>)}
                        {visiblePages.length === 0 && (
                            <TableEmptyRow colSpan={7}>{emptyMessage}</TableEmptyRow>
                        )}
                    </TableBody>
                </Table>
            </TableCard>
        </div>
    )
}
