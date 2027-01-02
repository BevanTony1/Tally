'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatAmount, formatCents, toCents } from '@/app/lib/amounts'
import { logoUrl } from '@/app/lib/company-options'
import { quantityText, receiptTypes, type Receipt } from '@/app/lib/receipt-options'
import { taxLabel } from '@/app/lib/tax-options'
import { cn } from '@/lib/utils'

const paperWidth = 80
const toMillimeters = (pixels: number) => pixels * 25.4 / 96

// While this is there, the browser prints only the receipt, on a page of the same size. A dialog can have locked the scrolling
// of the page, which would cut the receipt off at the height of the screen.
const getPrintStyle = (height: number) => `
@page { size: ${paperWidth}mm ${height}mm; margin: 0 }
@media print {
    html, body { display: block !important; position: static !important; width: auto !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; background: white !important; color-scheme: light !important }
    body > :not([data-printed-receipt]) { display: none !important }
}`

// Like 14:05, on the clock of this device. Nothing when it was saved on another day than its date, because then the time isn't from that day.
function getTime({ savedAt, date }: Receipt){
    const saved = new Date(savedAt)
    const day = [saved.getFullYear(), saved.getMonth() + 1, saved.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
    return day === date ? [saved.getHours(), saved.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':') : ''
}

// The label wraps when it is long, or for text the text does. An amount stays in one piece, whatever the tax is called.
function Row({ label, text, isAmount, isTotal }: { label: string, text: string, isAmount?: boolean, isTotal?: boolean }){
    return(
        <div className={cn('flex justify-between gap-3', isTotal && 'text-base font-bold')}>
            <dt className={isAmount ? 'min-w-0 wrap-anywhere' : 'shrink-0'}>{label}</dt>
            <dd className={cn('text-right wrap-anywhere tabular-nums', isAmount ? 'max-w-full shrink-0' : 'min-w-0')}>{text}</dd>
        </div>
    )
}

// The paper itself, for a printer of 80 mm. Only for print: on the screen it is out of sight.
export default function PrintedReceipt({ receipt, onDone }: { receipt: Receipt, onDone: () => void }){
    const paperRef = useRef<HTMLDivElement>(null)
    const logoRef = useRef<HTMLImageElement>(null)
    const [height, setHeight] = useState<number | null>(null)

    useEffect(() => {
        let isGone = false
        const measure = async () => {
            // A logo that can't be loaded is left out, and the rest can still be printed
            await Promise.all([document.fonts.ready, logoRef.current?.decode().catch(() => { if(logoRef.current) logoRef.current.style.display = 'none' })])
            // A bit of room, because rounding could move the last line to a second page
            if(!isGone && paperRef.current) setHeight(Math.ceil(toMillimeters(paperRef.current.getBoundingClientRect().height)) + 1)
        }
        void measure()
        return () => { isGone = true }
    }, [])

    useEffect(() => {
        if(height === null) return
        // Later, so the page has its size, and so it opens once when React runs this twice in development
        const timer = setTimeout(() => {
            window.print()
            // Not on afterprint, because on an iPhone that comes while the print window is still making its preview
            window.addEventListener('pointerdown', onDone)
            window.addEventListener('keydown', onDone)
        })
        return () => {
            clearTimeout(timer)
            window.removeEventListener('pointerdown', onDone)
            window.removeEventListener('keydown', onDone)
        }
    }, [height, onDone])

    const { company, cash, currency, lines, taxMode, total } = receipt
    const showAmount = (amount: string) => formatAmount(amount, currency)
    const isReturn = receipt.type === 'return'
    const isSplit = receipt.payments.length > 1
    const tax = taxLabel({ name: receipt.taxName, rate: receipt.taxRate })
    const details = [
        ...(receipt.saleId === null ? [] : [{ label: 'From', text: `${receiptTypes.sale.label} #${receipt.saleId}` }]),
        { label: 'Date', text: `${receipt.date} ${getTime(receipt)}`.trim() },
        ...(receipt.location === null ? [] : [{ label: 'Location', text: receipt.location }]),
        ...(receipt.cashier === null ? [] : [{ label: 'Cashier', text: receipt.cashier }]),
        ...(receipt.customer === null ? [] : [{ label: 'Customer', text: receipt.customer }])
    ]

    return createPortal(
        <div ref={paperRef} data-printed-receipt aria-hidden className='pointer-events-none invisible fixed top-0 -left-[200vw] grid gap-3 bg-white px-[4mm] py-[3mm] font-sans text-xs leading-snug text-black print:visible print:static' style={{ width: `${paperWidth}mm` }}>
            {height !== null && <style>{getPrintStyle(height)}</style>}
            <div className='grid justify-items-center gap-0.5 text-center wrap-anywhere *:min-w-0'>
                {/* eslint-disable-next-line @next/next/no-img-element -- behind the sign-in, and it has to be there before printing */}
                {company.logo && <img ref={logoRef} src={logoUrl(company.logo)} alt='' className='mb-1 max-h-[20mm] max-w-[50mm] object-contain grayscale'/>}
                {company.name && <p className='text-base font-bold'>{company.name}</p>}
                {company.address && <p className='whitespace-pre-line'>{company.address}</p>}
                {company.phone && <p>{company.phone}</p>}
                {company.email && <p>{company.email}</p>}
                {company.taxNumber && <p>Tax number: {company.taxNumber}</p>}
            </div>
            <div className='grid gap-1'>
                <p className='text-base font-bold'>{receiptTypes[receipt.type].label} #{receipt.id}</p>
                <dl>{details.map((detail) => <Row key={detail.label} {...detail}/>)}</dl>
            </div>
            <ul className='grid gap-1.5 border-y border-dashed border-black py-2'>
                {lines.map((line) => (
                    <li key={line.id} className='break-inside-avoid'>
                        <p className='wrap-anywhere'>{line.name}</p>
                        <p className='flex flex-wrap justify-between gap-x-3 tabular-nums'>
                            <span>{quantityText(line.quantity, line.unit)} × {showAmount(line.price)}</span>
                            <span className='ml-auto'>{showAmount(line.amount)}</span>
                        </p>
                    </li>
                ))}
            </ul>
            <dl className='grid gap-0.5'>
                {taxMode === 'added' && <Row label='Subtotal' text={showAmount(formatCents(toCents(total)! - toCents(receipt.taxAmount)!))} isAmount/>}
                {taxMode === 'added' && <Row label={tax} text={showAmount(receipt.taxAmount)} isAmount/>}
                <Row label={isReturn ? 'Refund' : 'Total'} text={showAmount(total)} isAmount isTotal/>
                {taxMode === 'included' && <Row label={`Includes ${tax}`} text={showAmount(receipt.taxAmount)} isAmount/>}
                {isSplit ? receipt.payments.map(({ name, amount }, index) => <Row key={index} label={name} text={showAmount(amount)} isAmount/>) : <Row label={isReturn ? 'Refunded by' : 'Paid with'} text={receipt.payments[0].name}/>}
                {cash && <Row label={isSplit ? 'Cash received' : 'Received'} text={showAmount(cash.received)} isAmount/>}
                {cash && <Row label='Change' text={showAmount(cash.change)} isAmount/>}
            </dl>
            {company.text && <p className='text-center whitespace-pre-line wrap-anywhere'>{company.text}</p>}
        </div>,
        document.body
    )
}
