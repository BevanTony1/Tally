'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatAmount } from '@/app/lib/amounts'
import { logoUrl } from '@/app/lib/company-options'
import { units } from '@/app/lib/item-options'
import { getPrintStyle } from '@/app/lib/print-style'
import type { PrintableQuotation } from '@/app/lib/quotation-options'
import { usePrintWindow } from '@/hooks/use-print-window'
import { cn } from '@/lib/utils'

type PrintedDocumentProps = {
    // Like "Invoice", which the number comes after
    name: string
    paper: Pick<PrintableQuotation, 'id' | 'company' | 'currency' | 'customer' | 'lines' | 'note'>
    dates: { label: string, date: string, isImportant?: boolean }[]
    location?: string | null
    // Below the lines
    rows: { label: string, text: string, isTotal?: boolean }[]
    onDone: () => void
}

// The paper of an invoice or a quotation, as many pages as it needs. Only for print: on the screen it is out of sight.
// Without a size for the page, so the printer uses the paper it has, like A4 or Letter.
export default function PrintedDocument({ name, paper, dates, location = null, rows, onDone }: PrintedDocumentProps){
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
    usePrintWindow(isReady, onDone, `${name} ${paper.id}`)

    const { company, customer } = paper
    const showAmount = (amount: string) => formatAmount(amount, paper.currency)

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
                    <p className='mb-2 text-2xl font-bold'>{name} #{paper.id}</p>
                    {dates.map(({ label, date, isImportant }) => <p key={label}>{label}: <span className={cn('tabular-nums', isImportant && 'font-bold')}>{date}</span></p>)}
                    {location !== null && <p>{location}</p>}
                </div>
            </div>
            <div className='mt-8 wrap-anywhere'>
                <p className='text-xs text-neutral-600'>{name} for</p>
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
                    {paper.lines.map((line) => (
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
            {paper.note && <p className='mt-8 whitespace-pre-line wrap-anywhere'>{paper.note}</p>}
        </div>,
        document.body
    )
}
