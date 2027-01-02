import { randomUUID } from 'node:crypto'
import { Suspense } from 'react'
import InvoiceForm from '@/app/components/ui/InvoiceForm'
import { FormSkeleton } from '@/app/components/ui/Skeletons'
import { createInvoice } from '@/app/actions/invoices'
import { db } from '@/db/index'
import { selectTax } from '@/app/lib/accounting'
import { getInvoiceOptions, getLocationOptions, getRecentInvoiceKeys, verifyPageAccess } from '@/app/lib/dal'
import { invoiceRoute } from '@/app/lib/invoice-options'

async function NewInvoiceContent(){
    await verifyPageAccess(invoiceRoute, 'canCreate')
    const [{ customers, items }, locations, tax, usedKeys] = await Promise.all([getInvoiceOptions(), getLocationOptions(), selectTax(db), getRecentInvoiceKeys()])
    return <InvoiceForm action={createInvoice} customers={customers} items={items} locations={locations} tax={tax} invoiceKey={randomUUID()} usedKeys={usedKeys}/>
}

export default function NewInvoice(){
    return(
        <Suspense fallback={<FormSkeleton fields={5}/>}>
            <NewInvoiceContent/>
        </Suspense>
    )
}
