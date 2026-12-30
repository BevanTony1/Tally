'use client'
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/ui/combobox'

type PickerItem = { id: number, name: string, sku: string }

type ItemPickerProps<T extends PickerItem> = {
    id?: string
    // Without a label of its own
    'aria-label'?: string
    // Sends the id of the item with the form
    name?: string
    items: T[]
    // The id of the picked item, or empty
    value: string
    onChange: (value: string) => void
}

// Finds an item by its name or SKU
export default function ItemPicker<T extends PickerItem>({ id, 'aria-label': ariaLabel, name, items, value, onChange }: ItemPickerProps<T>){
    return(
        <>
            {name && <input type='hidden' name={name} value={value}/>}
            <Combobox
              items={items}
              value={items.find((item) => String(item.id) === value) ?? null}
              onValueChange={(item: T | null) => onChange(item ? String(item.id) : '')}
              itemToStringLabel={(item: T) => `${item.name} (${item.sku})`}
            >
                <ComboboxInput id={id} aria-label={ariaLabel} placeholder='Search by name or SKU' className='w-full' showClear={value !== ''}/>
                <ComboboxContent>
                    <ComboboxEmpty>{items.length === 0 ? 'No items yet.' : 'No items found.'}</ComboboxEmpty>
                    <ComboboxList>
                        {(item: T) => (
                            <ComboboxItem key={item.id} value={item}>
                                <span className='truncate'>{item.name}</span>
                                <span className='text-xs text-muted-foreground'>{item.sku}</span>
                            </ComboboxItem>
                        )}
                    </ComboboxList>
                </ComboboxContent>
            </Combobox>
        </>
    )
}
