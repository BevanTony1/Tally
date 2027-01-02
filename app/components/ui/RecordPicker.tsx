'use client'
import { useState, type ComponentProps } from 'react'
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/ui/combobox'

type RecordPickerProps<T extends { id: number }> = {
    id?: string
    // Without a label of its own
    'aria-label'?: string
    // Sends the id of the record with the form
    name?: string
    records: T[]
    getLabel: (record: T) => string
    // Shown after the label, and searched too
    getDetail?: (record: T) => string
    // Whether a scanner that types this text means exactly this record. Then it is the only result, and Enter picks it.
    isScanned?: (record: T, text: string) => boolean
    // The id of the picked record, or empty
    value: string
    // typed is what was in the field before picking
    onChange: (value: string, typed: string) => void
    placeholder: string
    // Without any records
    emptyMessage: string
}

// Picks something that was saved before, by typing part of it
export default function RecordPicker<T extends { id: number }>({ id, 'aria-label': ariaLabel, name, records, getLabel, getDetail, isScanned, value, onChange, placeholder, emptyMessage }: RecordPickerProps<T>){
    const [typed, setTyped] = useState('')
    const scanned = isScanned && typed.trim() !== '' ? records.find((record) => isScanned(record, typed)) : undefined

    const handleKeyDown: ComponentProps<typeof ComboboxInput>['onKeyDown'] = (event) => {
        // Enter can also confirm what is typed with an input method, like for Japanese
        if(event.key !== 'Enter' || event.nativeEvent.isComposing || !isScanned) return
        // A scanner presses Enter too, and that shouldn't submit the form. The list still picks what is highlighted.
        event.preventDefault()
        const input = event.currentTarget
        if(scanned){
            // Once its name is in the field. Selected, so another scan replaces it.
            setTimeout(() => { if(document.activeElement === input) input.select() })
        } else if(!input.getAttribute('aria-activedescendant')){
            // Without this, the list goes back to what was picked before, as if the scan worked
            event.preventBaseUIHandler()
            input.select()
        }
    }

    return(
        <>
            {name && <input type='hidden' name={name} value={value}/>}
            <Combobox
              items={records}
              value={records.find((record) => String(record.id) === value) ?? null}
              onValueChange={(record: T | null) => onChange(record ? String(record.id) : '', typed)}
              onInputValueChange={setTyped}
              filter={scanned && ((record: T) => record === scanned)}
              autoHighlight={scanned !== undefined}
              itemToStringLabel={(record: T) => getDetail?.(record) ? `${getLabel(record)} (${getDetail(record)})` : getLabel(record)}
              // Typing finds the others. Showing thousands at once is slow.
              limit={100}
            >
                <ComboboxInput id={id} aria-label={ariaLabel} placeholder={placeholder} onKeyDown={handleKeyDown} className='w-full' showClear={value !== ''}/>
                <ComboboxContent>
                    <ComboboxEmpty>{records.length === 0 ? emptyMessage : 'Nothing found.'}</ComboboxEmpty>
                    <ComboboxList>
                        {(record: T) => (
                            <ComboboxItem key={record.id} value={record}>
                                <span className='truncate'>{getLabel(record)}</span>
                                {getDetail && <span className='text-xs text-muted-foreground'>{getDetail(record)}</span>}
                            </ComboboxItem>
                        )}
                    </ComboboxList>
                </ComboboxContent>
            </Combobox>
        </>
    )
}
