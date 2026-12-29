import { cn } from '@/lib/utils'
import { pageTypeNames, pageTypes, type PageType } from '@/app/lib/page-types'

type PageTypeFieldProps = {
    value: PageType
    onChange: (type: PageType) => void
    className?: string
    error?: string
}

export default function PageTypeField({ value, onChange, className, error }: PageTypeFieldProps){
    return(
        <fieldset className={cn('grid gap-2', className)}>
            <legend className='mb-2 text-sm leading-none font-medium'>Type</legend>
            {pageTypeNames.map((type) => (
                <label key={type} className='flex cursor-pointer gap-3 rounded-2xl border p-4 has-checked:border-primary has-checked:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50'>
                    <input type='radio' name='type' value={type} checked={type === value} onChange={() => onChange(type)} required className='mt-0.5 size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-muted-foreground outline-none checked:border-5 checked:border-primary'/>
                    <span className='grid gap-1'>
                        <span className='text-sm font-medium'>{pageTypes[type].label}</span>
                        <span className='text-sm text-muted-foreground'>{pageTypes[type].description}</span>
                    </span>
                </label>
            ))}
            {error && <p className='text-red-500 text-sm'>{error}</p>}
        </fieldset>
    )
}
