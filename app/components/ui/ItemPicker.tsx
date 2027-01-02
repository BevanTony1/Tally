'use client'
import RecordPicker from './RecordPicker'
import { findBarcode, isScanned, type Scannable } from '@/app/lib/barcode-options'
import type { Unit } from '@/app/lib/item-options'

type ItemPickerProps = {
    id?: string
    // Without a label of its own
    'aria-label'?: string
    // Sends the id of the item with the form
    name?: string
    items: ({ id: number, name: string } & Scannable)[]
    // The id of the picked item, or empty
    value: string
    // With the unit when the barcode of another unit was scanned, like the one on a box
    onChange: (value: string, unit?: Unit) => void
}

// Finds an item by its name or SKU, or by scanning it
export default function ItemPicker({ items, onChange, ...props }: ItemPickerProps){
    const handleChange = (value: string, typed: string) => {
        const item = items.find((item) => String(item.id) === value)
        onChange(value, (item && findBarcode(item, typed)?.unit) ?? undefined)
    }

    return <RecordPicker {...props} records={items} getLabel={(item) => item.name} getDetail={(item) => item.sku} isScanned={isScanned} onChange={handleChange} placeholder='Search by name or SKU, or scan' emptyMessage='No items yet.'/>
}
