import { divideRounded, formatCents, toCents } from './amounts'

export const accountingRoute = '/accounting'

// The fields of Accounting Settings that the app reads, by fields.key. Added by the migration add_sales_pages.
export const taxFieldKeys = { mode: 'tax_mode', rate: 'tax_rate', name: 'tax_name' }

// The key is what gets saved in sales.tax_mode. The label is an option of the field, and saved with the settings. Don't rename either.
export const taxModes = {
    none: { label: 'No tax' },
    included: { label: 'Included in prices' },
    added: { label: 'Added on top' }
}

export type TaxMode = keyof typeof taxModes

// The rate is a percentage, like 12 or 2.5
export type Tax = { mode: TaxMode, name: string, rate: string }

export const noTax: Tax = { mode: 'none', name: '', rate: '0' }

export const toTaxMode = (label: unknown) => (Object.keys(taxModes) as TaxMode[]).find((mode) => taxModes[mode].label === label) ?? 'none'

// Why a rate can't be used, or null when it can
export function checkTaxRate(rate: string){
    const hundredths = toCents(rate)
    if(hundredths === null) return 'Tax rate must be a number like 12 or 2.5'
    return hundredths > BigInt(0) && hundredths < BigInt(10000) ? null : 'Tax rate must be more than 0 and less than 100'
}

// Rounded once for the whole sale. The total is what the customer pays.
export function addTax(subtotal: bigint, { mode, rate }: Pick<Tax, 'mode' | 'rate'>){
    const hundredths = toCents(rate) ?? BigInt(0)
    const whole = BigInt(10000)
    if(mode === 'included') return { taxAmount: divideRounded(subtotal * hundredths, whole + hundredths), total: subtotal }
    if(mode === 'added'){
        const taxAmount = divideRounded(subtotal * hundredths, whole)
        return { taxAmount, total: subtotal + taxAmount }
    }
    return { taxAmount: BigInt(0), total: subtotal }
}

// Like "VAT 12%"
export const taxLabel = ({ name, rate }: Pick<Tax, 'name' | 'rate'>) => `${name || 'Tax'} ${rate.includes('.') ? rate.replace(/\.?0+$/, '') : rate}%`

export type TaxedTotal = { total: string, taxMode: TaxMode, taxName: string, taxRate: string, taxAmount: string }

// The rows below the lines. Tax that is added on top is part of how the total came about, so it comes first.
export function taxedTotals({ total, taxMode, taxName, taxRate, taxAmount }: TaxedTotal){
    const label = taxLabel({ name: taxName, rate: taxRate })
    return [
        ...(taxMode === 'added' ? [{ label: 'Subtotal', amount: formatCents(toCents(total)! - toCents(taxAmount)!), isTotal: false }, { label, amount: taxAmount, isTotal: false }] : []),
        { label: 'Total', amount: total, isTotal: true },
        ...(taxMode === 'included' ? [{ label: `Includes ${label}`, amount: taxAmount, isTotal: false }] : [])
    ]
}
