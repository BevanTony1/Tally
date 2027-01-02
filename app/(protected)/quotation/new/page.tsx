import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import { NewQuotationForm } from '@/app/components/ui/QuotationForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { saveQuotation } from '@/app/actions/quotations'
import { db } from '@/db/index'
import { selectTax } from '@/app/lib/accounting'
import { getQuotationOptions, getRecentQuotationKeys } from '@/app/lib/dal'

async function NewQuotationContent(){
    // Checks the access too
    const { customers, items } = await getQuotationOptions(null)
    const [tax, usedKeys] = await Promise.all([selectTax(db), getRecentQuotationKeys()])
    return <NewQuotationForm action={saveQuotation.bind(null, null)} customers={customers} items={items} tax={tax} quotationKey={randomUUID()} usedKeys={usedKeys}/>
}

export default function NewQuotation(){
    return(
        <Suspense fallback={<FormSkeleton fields={4}/>}>
            <NewQuotationContent/>
        </Suspense>
    )
}
