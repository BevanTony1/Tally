'use client'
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
    // The id of the picked record, or empty
    value: string
    onChange: (value: string) => void
    placeholder: string
    // Without any records
    emptyMessage: string
}

// Picks something that was saved before, by typing part of it
export default function RecordPicker<T extends { id: number }>({ id, 'aria-label': ariaLabel, name, records, getLabel, getDetail, value, onChange, placeholder, emptyMessage }: RecordPickerProps<T>){
    return(
        <>
            {name && <input type='hidden' name={name} value={value}/>}
            <Combobox
              items={records}
              value={records.find((record) => String(record.id) === value) ?? null}
              onValueChange={(record: T | null) => onChange(record ? String(record.id) : '')}
              itemToStringLabel={(record: T) => getDetail?.(record) ? `${getLabel(record)} (${getDetail(record)})` : getLabel(record)}
              // Typing finds the others. Showing thousands at once is slow.
              limit={100}
            >
                <ComboboxInput id={id} aria-label={ariaLabel} placeholder={placeholder} className='w-full' showClear={value !== ''}/>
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
