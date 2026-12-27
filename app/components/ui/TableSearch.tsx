'use client'
import { RiArrowDownSLine, RiSearchLine } from '@remixicon/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { allColumns, searchMatches, searchMatchNames, type TableSearchState } from '@/hooks/use-table-search'

type TableSearchProps = {
    search: TableSearchState
    // What is searched, like "Search users"
    label: string
}

export default function TableSearch({ search, label }: TableSearchProps){
    const columns = [{ key: allColumns, label: 'All columns' }, ...search.columns]
    const columnLabel = columns.find(({ key }) => key === search.column)?.label
    const matchLabel = searchMatches[search.match].label

    return(
        <InputGroup className='max-w-md'>
            <InputGroupAddon><RiSearchLine/></InputGroupAddon>
            <InputGroupInput type='search' placeholder={`${label}...`} aria-label={label} value={search.query} onChange={(event) => search.setQuery(event.target.value)}/>
            <InputGroupAddon align='inline-end'>
                <DropdownMenu>
                    <DropdownMenuTrigger render={<InputGroupButton aria-label={`Search options: ${columnLabel}, ${matchLabel}`}/>}>
                        <span className='max-w-28 truncate'>{columnLabel}</span>
                        {search.match !== 'contains' && <span className='hidden sm:inline'>· {matchLabel}</span>}
                        <RiArrowDownSLine/>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align='end' className='w-48'>
                        <DropdownMenuRadioGroup value={search.column} onValueChange={search.setColumn}>
                            <DropdownMenuLabel>Search in</DropdownMenuLabel>
                            {columns.map(({ key, label }) => <DropdownMenuRadioItem key={key} value={key}><span className='truncate'>{label}</span></DropdownMenuRadioItem>)}
                        </DropdownMenuRadioGroup>
                        <DropdownMenuSeparator/>
                        <DropdownMenuRadioGroup value={search.match} onValueChange={search.setMatch}>
                            <DropdownMenuLabel>Match</DropdownMenuLabel>
                            {searchMatchNames.map((name) => <DropdownMenuRadioItem key={name} value={name}>{searchMatches[name].label}</DropdownMenuRadioItem>)}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </InputGroupAddon>
        </InputGroup>
    )
}
