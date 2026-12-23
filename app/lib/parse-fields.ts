import * as z from 'zod'
import { fieldTypeNames } from './field-types'

const idSchema = z.int().positive().max(2147483647)

const draftFieldsSchema = z.array(z.object({
    key: z.string().max(50),
    id: idSchema.nullable(),
    label: z.string().trim(),
    type: z.enum(fieldTypeNames),
    required: z.boolean(),
    // One choice per line
    options: z.string().transform((value) => [...new Set(value.split('\n').map((option) => option.trim()).filter(Boolean))])
})).max(100)

function parseJson(value: FormDataEntryValue | null){
    try {
        return JSON.parse(String(value ?? '[]'))
    } catch {
        return null
    }
}

// Reads the fields a page form submits as JSON. Errors are by draft key.
export function parseFields(formData: FormData){
    const parsedFields = draftFieldsSchema.safeParse(parseJson(formData.get('fields')))
    const parsedDeletedIds = z.array(idSchema).max(1000).safeParse(parseJson(formData.get('deletedFieldIds')))
    if(!parsedFields.success || !parsedDeletedIds.success) return null

    const errors: Record<string, string> = {}
    const labels = new Set<string>()
    const fields = parsedFields.data.map(({ key, ...field }) => {
        if(!field.label) errors[key] = 'Label is required'
        else if(field.label.length > 255) errors[key] = 'Label is too long'
        else if(labels.has(field.label)) errors[key] = 'Another field already has this label'
        else if(field.type === 'select' && field.options.length === 0) errors[key] = 'Add at least one choice'
        else if(field.options.length > 100 || field.options.some((option) => option.length > 255)) errors[key] = 'Use at most 100 choices of 255 characters'
        labels.add(field.label)

        return {
            ...field,
            required: field.type !== 'checkbox' && field.required,
            options: field.type === 'select' ? field.options : []
        }
    })

    return { fields, deletedIds: parsedDeletedIds.data, errors, success: Object.keys(errors).length === 0 }
}

export type ParsedField = NonNullable<ReturnType<typeof parseFields>>['fields'][number]
