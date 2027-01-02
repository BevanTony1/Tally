'use client'
import { useState } from 'react'
import { RiAddLine } from '@remixicon/react'
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/ui/combobox'
import { Label } from '@/components/ui/label'
import { cleanCategoryName, maxCategoryName } from '@/app/lib/expense-options'

type ExpenseCategoryFieldProps = {
    categories: string[]
    // What the expense already had, so it isn't new, also when it was renamed meanwhile
    startCategory?: string
    // The name, because a new one is only saved together with the expense
    value: string
    onChange: (category: string) => void
    error?: string
}

// Picks a category, or adds the name that was typed
export default function ExpenseCategoryField({ categories, startCategory, value, onChange, error }: ExpenseCategoryFieldProps){
    const [typed, setTyped] = useState('')
    const isKnown = (name: string) => categories.some((category) => category.toLowerCase() === name.toLowerCase())
    const newName = cleanCategoryName(typed)
    // What was picked stays in the list, also while it is new
    const names = [...categories, ...(value !== '' && !categories.includes(value) ? [value] : [])]
    const canAdd = newName !== '' && !isKnown(newName) && newName.toLowerCase() !== value.toLowerCase()

    return(
        <div className='grid content-start gap-2'>
            <Label htmlFor='expense-category'>Category</Label>
            <input type='hidden' name='category' value={value}/>
            <Combobox
              items={canAdd ? [...names, newName] : names}
              value={value === '' ? null : value}
              onValueChange={(category: string | null) => onChange(category ?? '')}
              onInputValueChange={setTyped}
              // By the name as it is saved, so extra spaces don't hide it
              filter={(name: string, query) => name.toLowerCase().includes(cleanCategoryName(query).toLowerCase())}
              // So Enter picks what was typed
              autoHighlight
            >
                <ComboboxInput id='expense-category' placeholder='Search, or type a new one' maxLength={maxCategoryName} aria-required aria-invalid={error ? true : undefined} aria-describedby={error ? 'expense-category-error' : undefined} className='w-full' showClear={value !== ''}/>
                <ComboboxContent>
                    <ComboboxEmpty>Type a name to add the first one.</ComboboxEmpty>
                    <ComboboxList>
                        {(name: string) => (
                            <ComboboxItem key={name} value={name}>
                                {canAdd && name === newName ? <><RiAddLine/><span className='truncate'>Add &quot;{name}&quot;</span></> : <span className='truncate'>{name}</span>}
                            </ComboboxItem>
                        )}
                    </ComboboxList>
                </ComboboxContent>
            </Combobox>
            {error && <p id='expense-category-error' className='text-red-500 text-sm'>{error}</p>}
            {value !== '' && value !== startCategory && !isKnown(value) && <p className='text-sm text-muted-foreground'>This is a new category. It is added when you save the expense.</p>}
        </div>
    )
}
