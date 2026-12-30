import type { ReactNode } from 'react'
import FormCard from './FormCard'
import FormHeader from './FormHeader'
import { ImagePreview } from './ImageField'
import { formatValue, type DocumentData, type Field } from '@/app/lib/field-types'

type DocumentDetailsProps = {
    title: string
    fields: Field[]
    data: DocumentData
    // Buttons for what the user can still do
    children?: ReactNode
}

// A saved document for users who can't edit it
export default function DocumentDetails({ title, fields, data, children }: DocumentDetailsProps){
    return(
        <FormCard>
            <FormHeader title={title} description='Your role can&apos;t edit this.'>{children}</FormHeader>
            <dl className='grid gap-x-8 gap-y-6 lg:grid-cols-2 2xl:grid-cols-3'>
                {fields.map((field) => (
                    <div key={field.id} className={field.type === 'textarea' ? 'col-span-full grid content-start gap-2' : 'grid content-start gap-2'}>
                        <dt className='text-sm font-medium'>{field.label}</dt>
                        <dd className='text-sm whitespace-pre-wrap wrap-anywhere text-muted-foreground'>{field.type === 'image' && data[field.id] ? <ImagePreview value={String(data[field.id])} label={field.label}/> : formatValue(field, data[field.id]) || '-'}</dd>
                    </div>
                ))}
            </dl>
        </FormCard>
    )
}
