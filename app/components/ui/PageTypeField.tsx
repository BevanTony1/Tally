import { pageTypeNames, pageTypes, type PageType } from '@/app/lib/page-types'

type PageTypeFieldProps = {
    defaultValue: PageType
    error?: string
}

export default function PageTypeField({ defaultValue, error }: PageTypeFieldProps){
    return(
        <fieldset className='grid gap-2'>
            <legend className='mb-2 text-sm leading-none font-medium'>Type</legend>
            {pageTypeNames.map((type) => (
                <label key={type} className='flex cursor-pointer gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50'>
                    <input type='radio' name='type' value={type} defaultChecked={type === defaultValue} required className='mt-0.5 size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-muted-foreground outline-none checked:border-5 checked:border-primary'/>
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
