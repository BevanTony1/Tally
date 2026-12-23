// The key is what gets saved in fields.type, so don't rename keys that are in use
export const fieldTypes = {
  text: { label: 'Text' },
  textarea: { label: 'Long text' },
  number: { label: 'Number' },
  date: { label: 'Date' },
  select: { label: 'Dropdown' },
  checkbox: { label: 'Checkbox' },
} satisfies Record<string, { label: string }>

export type FieldType = keyof typeof fieldTypes

export const fieldTypeNames = Object.keys(fieldTypes) as FieldType[]

// A field of a page, as the user defined it
export type Field = {
  id: number
  label: string
  type: FieldType
  required: boolean
  // The choices of a dropdown, empty for other types
  options: string[]
}

export type FieldValue = string | number | boolean | null

// A document's values by field id, so renaming a field keeps its values
export type DocumentData = Record<string, FieldValue>

export const fieldInputName = (fieldId: number) => `field-${fieldId}`

// A field being edited in a page form. The id is null until it is saved.
export type DraftField = {
  key: string
  id: number | null
  label: string
  type: FieldType
  required: boolean
  // One choice per line
  options: string
}

export function toDraftField(field: Field): DraftField {
  return { ...field, key: `field-${field.id}`, options: field.options.join('\n') }
}
