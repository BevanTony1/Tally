import type { ReactNode } from 'react'

// What was saved, for screens where it can't be edited
export default function DetailList({ details }: { details: { label: string, text: ReactNode }[] }){
    return(
        <dl className='grid gap-x-8 gap-y-6 lg:grid-cols-2'>
            {details.map(({ label, text }) => (
                <div key={label} className='grid content-start gap-2'>
                    <dt className='text-sm font-medium'>{label}</dt>
                    <dd className='text-sm whitespace-pre-wrap wrap-anywhere text-muted-foreground'>{text || '-'}</dd>
                </div>
            ))}
        </dl>
    )
}
