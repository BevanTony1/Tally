'use client'
import RecordPicker from './RecordPicker'

type ItemPickerProps = {
    id?: string
    // Without a label of its own
    'aria-label'?: string
    // Sends the id of the item with the form
    name?: string
    items: { id: number, name: string, sku: string }[]
    // The id of the picked item, or empty
    value: string
    onChange: (value: string) => void
}

// Finds an item by its name or SKU
export default function ItemPicker({ items, ...props }: ItemPickerProps){
    return <RecordPicker {...props} records={items} getLabel={(item) => item.name} getDetail={(item) => item.sku} placeholder='Search by name or SKU' emptyMessage='No items yet.'/>
}
