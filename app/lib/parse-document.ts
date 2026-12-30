import * as z from 'zod'
import { fieldInputName, type DocumentData, type Field, type FieldValue } from './field-types'
import { pngPrefix } from './image-options'

type ParsedValue = { value: FieldValue } | { error: string }

function parseValue(field: Field, rawValue: FormDataEntryValue | null): ParsedValue {
    if(field.type === 'checkbox') return { value: rawValue === 'on' }

    const value = typeof rawValue === 'string' ? rawValue.trim() : ''
    if(!value) return field.required ? { error: `${field.label} is required` } : { value: null }

    switch(field.type){
        case 'text':
            return value.length <= 255 ? { value } : { error: `${field.label} is too long` }
        case 'textarea':
            return value.length <= 10000 ? { value } : { error: `${field.label} is too long` }
        case 'number':
            return Number.isFinite(Number(value)) ? { value: Number(value) } : { error: `${field.label} must be a number` }
        case 'date':
            return z.iso.date().safeParse(value).success ? { value } : { error: `${field.label} must be a date` }
        case 'select':
            return field.options.includes(value) ? { value } : { error: `Choose a ${field.label} from the list` }
        case 'image':
            // A new picture or the name of the saved one. Saving checks which, because this doesn't know what was saved.
            return { value }
    }
}

// Checks a submitted form against the page's fields
export function parseDocument(fields: Field[], formData: FormData){
    const data: DocumentData = {}
    const inputs: DocumentData = {}
    const errors: Record<string, string> = {}

    for (const field of fields) {
        const rawValue = formData.get(fieldInputName(field.id))
        const result = parseValue(field, rawValue)
        // The browser still has a new picture, so that doesn't go back
        inputs[field.id] = field.type === 'checkbox' ? rawValue === 'on' : field.type === 'image' && 'value' in result && String(result.value).startsWith(pngPrefix) ? '' : String(rawValue ?? '')
        if('error' in result) errors[field.id] = result.error
        else data[field.id] = result.value
    }

    return { success: Object.keys(errors).length === 0, data, inputs, errors }
}
