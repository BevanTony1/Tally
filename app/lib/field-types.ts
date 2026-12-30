// The key is what gets saved in fields.type, so don't rename keys that are in use
export const fieldTypes = {
  text: { label: 'Text' },
  textarea: { label: 'Long text' },
  number: { label: 'Number' },
  date: { label: 'Date' },
  select: { label: 'Dropdown' },
  checkbox: { label: 'Checkbox' },
  // Saved as the name of its file, see uploads.ts. Only for the logo of the company.
  image: { label: 'Picture' },
} satisfies Record<string, { label: string }>

export type FieldType = keyof typeof fieldTypes

// A field of a page, as the user defined it
export type Field = {
  id: number
  label: string
  type: FieldType
  required: boolean
  // The choices of a dropdown, empty for other types
  options: string[]
  // Only for the fields the app itself reads, see tax-options.ts and company-options.ts
  key: string | null
}

export type FieldValue = string | number | boolean | null

// A document's values by field id, so renaming a field keeps its values
export type DocumentData = Record<string, FieldValue>

// How a value looks in lists
export function formatValue(field: Field, value: FieldValue | undefined){
  if(field.type === 'checkbox') return value ? 'Yes' : 'No'
  return value === null || value === undefined ? '' : String(value)
}

export const fieldInputName = (fieldId: number) => `field-${fieldId}`
