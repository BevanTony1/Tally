import { toCents } from './amounts'

// The field of Accounting Settings with the amount above which a purchase order needs approval, by fields.key. Added by the migration add_approval_amount.
export const approvalAmountKey = 'approval_amount'

// Why an amount can't be used, or null when it can
export const checkApprovalAmount = (amount: string) => toCents(amount) === null ? 'This must be an amount like 5000 or 5000.50' : null

// Exactly the amount is still fine. Without an amount, nothing needs approval.
export const needsApproval = (total: string, amount: string | null) => amount !== null && toCents(total)! > toCents(amount)!

// Someone else has to approve an order. Administrators don't need this check, so a business with one of them never gets stuck.
export function findApprovalProblem(order: { createdById: number | null, submittedById: number | null }, userId: number){
    if(order.createdById === userId) return 'You added this order, so someone else has to approve it.'
    if(order.submittedById === userId) return 'You sent this order for approval, so someone else has to approve it.'
    return null
}
