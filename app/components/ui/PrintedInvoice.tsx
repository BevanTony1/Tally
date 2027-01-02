'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatAmount, formatCents, toCents } from '@/app/lib/amounts'
import { billLeft } from '@/app/lib/bill-options'
import { logoUrl } from '@/app/lib/company-options'
import { toBillAmounts, type PrintableInvoice } from '@/app/lib/invoice-options'
import { units } from '@/app/lib/item-options'
import { getPrintStyle } from '@/app/lib/print-style'
import { taxLabel } from '@/app/lib/tax-options'
import { usePrintWindow } from '@/hooks/use-print-window'
import { cn } from '@/lib/utils'

// The paper itself, as many pages as it needs. Only for print: on the screen it is out of sight.
// Without a size for the page, so the printer uses the paper it has, like A4 or Letter.
export default function PrintedInvoice({ invoice, onDone }: { invoice: PrintableInvoice, onDone: () => void }){
    const logoRef = useRef<HTMLImageElement>(null)
    const [isReady, setIsReady] = useState(false)

    useEffect(() => {
        let isGone = false
        const load = async () => {
            // A logo that can't be loaded is left out, and the rest can still be printed
            await Promise.all([document.fonts.ready, logoRef.current?.decode().catch(() => { if(logoRef.current) logoRef.current.style.display = 'none' })])
            if(!isGone) setIsReady(true)
        }
        void load()
        return () => { isGone = true }
    }, [])
    usePrintWindow(isReady, onDone, `Invoice ${invoice.id}`)

    const { company, customer, taxMode } = invoice
    const showAmount = (amount: string) => formatAmount(amount, invoice.currency)
    const tax = taxLabel({ name: invoice.taxName, rate: invoice.taxRate })
    const amounts = toBillAmounts(invoice)
    const hasReturns = toCents(invoice.returned) !== BigInt(0)
    const hasPaid = toCents(amounts.paid) !== BigInt(0)
    const rows = [
        ...(taxMode === 'added' ? [{ label: 'Subtotal', text: showAmount(formatCents(toCents(invoice.total)! - toCents(invoice.taxAmount)!)) }, { label: tax, text: showAmount(invoice.taxAmount) }] : []),
        { label: 'Total', text: showAmount(invoice.total), isTotal: true },
        ...(taxMode === 'included' ? [{ label: `Includes ${tax}`, text: showAmount(invoice.taxAmount) }] : []),
        ...(hasReturns ? [{ label: 'Returned', text: `- ${showAmount(invoice.returned)}` }] : []),
        // Without what was given back
        ...(hasPaid ? [{ label: 'Paid', text: `- ${showAmount(amounts.paid)}` }] : []),
        ...(hasReturns || hasPaid ? [{ label: 'Left to pay', text: showAmount(billLeft(amounts)), isTotal: true }] : [])
    ]

    return createPortal(
        <div data-printed aria-hidden className='pointer-events-none invisible fixed top-0 -left-[300vw] w-[180mm] bg-white font-sans text-sm leading-normal text-black print:visible print:static print:w-auto'>
            {isReady && <style>{getPrintStyle('margin: 15mm')}</style>}
            <div className='flex items-start justify-between gap-8'>
                <div className='min-w-0 wrap-anywhere'>
                    {/* eslint-disable-next-line @next/next/no-img-element -- behind the sign-in, and it has to be there before printing */}
                    {company.logo && <img ref={logoRef} src={logoUrl(company.logo)} alt='' className='mb-2 max-h-[20mm] max-w-[60mm] object-contain'/>}
                    {company.name && <p className='text-base font-bold'>{company.name}</p>}
                    {company.address && <p className='whitespace-pre-line'>{company.address}</p>}
                    {company.phone && <p>{company.phone}</p>}
                    {company.email && <p>{company.email}</p>}
                    {company.taxNumber && <p>Tax number: {company.taxNumber}</p>}
                </div>
                <div className='shrink-0 text-right'>
                    <p className='mb-2 text-2xl font-bold'>Invoice #{invoice.id}</p>
                    <p>Invoice date: <span className='tabular-nums'>{invoice.date}</span></p>
                    <p>Due date: <span className='font-bold tabular-nums'>{invoice.dueDate}</span></p>
                    {invoice.location !== null && <p>{invoice.location}</p>}
                </div>
            </div>
            <div className='mt-8 wrap-anywhere'>
                <p className='text-xs text-neutral-600'>Invoice for</p>
                <p className='font-bold'>{customer.name}</p>
                {customer.address && <p className='whitespace-pre-line'>{customer.address}</p>}
                {customer.phone && <p>{customer.phone}</p>}
                {customer.email && <p>{customer.email}</p>}
            </div>
            {/* The head comes back on every page */}
            <table className='mt-8 w-full border-collapse'>
                <thead>
                    <tr className='border-b border-black text-left'>
                        <th className='py-2 pr-4 font-bold'>Item</th>
                        <th className='py-2 pr-4 text-right font-bold'>Quantity</th>
                        <th className='py-2 pr-4 font-bold'>Unit</th>
                        <th className='py-2 pr-4 text-right font-bold'>Price</th>
                        <th className='py-2 text-right font-bold'>Amount</th>
                    </tr>
                </thead>
                <tbody>
                    {invoice.lines.map((line) => (
                        <tr key={line.id} className='break-inside-avoid border-b border-neutral-300 align-top'>
                            <td className='py-2 pr-4 wrap-anywhere'>{line.name}</td>
                            <td className='py-2 pr-4 text-right tabular-nums'>{line.quantity}</td>
                            <td className='py-2 pr-4'>{units[line.unit].label}</td>
                            <td className='py-2 pr-4 text-right whitespace-nowrap tabular-nums'>{showAmount(line.price)}</td>
                            <td className='py-2 text-right whitespace-nowrap tabular-nums'>{showAmount(line.amount)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <dl className='mt-4 ml-auto grid w-[80mm] max-w-full break-inside-avoid gap-1'>
                {rows.map(({ label, text, isTotal }) => (
                    <div key={label} className={cn('flex justify-between gap-4', isTotal && 'text-base font-bold')}>
                        <dt className='min-w-0 wrap-anywhere'>{label}</dt>
                        <dd className='shrink-0 tabular-nums'>{text}</dd>
                    </div>
                ))}
            </dl>
            {invoice.note && <p className='mt-8 whitespace-pre-line wrap-anywhere'>{invoice.note}</p>}
        </div>,
        document.body
    )
}
