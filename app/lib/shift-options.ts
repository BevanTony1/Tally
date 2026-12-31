export const shiftRoute = '/shift'

// The field of Accounting Settings that makes a shift needed to sell, by fields.key. Added by the migration add_shifts_page.
export const shiftRequiredKey = 'shift_required'

export const shiftChangedMessage = 'Your shift was opened or closed meanwhile. Check it, and try again.'

// How the counted cash differs from what was expected, by an amount like -20.00
export function describeDifference(difference: string, showAmount: (amount: string) => string){
    if(/^-?0(\.0+)?$/.test(difference)) return { text: 'Exact', variant: 'secondary' } as const
    return difference.startsWith('-') ? { text: `${showAmount(difference.slice(1))} short`, variant: 'destructive' } as const : { text: `${showAmount(difference)} over`, variant: 'orange' } as const
}
