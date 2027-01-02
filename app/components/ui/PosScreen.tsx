'use client'
import { Suspense, useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAmounts } from './CurrencyProvider'
import FormCard from './FormCard'
import ListError from './ListError'
import LocationField from './LocationField'
import PosCart, { changeQuantity, type CartLine } from './PosCart'
import PosCustomer from './PosCustomer'
import PosHeldSales from './PosHeldSales'
import PosHold from './PosHold'
import PosItems, { type PosItem } from './PosItems'
import PosPayment from './PosPayment'
import PosShift from './PosShift'
import PrintReceiptButton from './PrintReceiptButton'
import { PosSkeleton } from './Skeletons'
import { completeSale } from '@/app/actions/sales'
import { formatCents, lineCents, toCents, toThousandths } from '@/app/lib/amounts'
import type { HeldSale } from '@/app/lib/held-sale-options'
import type { PosListData } from '@/app/lib/list-data'
import { unitWord, type Unit } from '@/app/lib/item-options'
import { hasSeveralLocations } from '@/app/lib/location-options'
import { readPosLocation, savePosLocation } from '@/app/lib/pos-location'
import { cashKey, settlePayments, type Payment } from '@/app/lib/payment-options'
import { customerGoneMessage, type Checkout, type CompletedSale } from '@/app/lib/sale-options'
import { addTax, taxLabel } from '@/app/lib/tax-options'
import { getSellUnits, sizeText, toOwnQuantity, type SellUnit } from '@/app/lib/unit-options'
import { readUnfinishedSale, saveUnfinishedSale } from '@/app/lib/unfinished-sale'
import { listKeys, refreshList, useList } from '@/hooks/use-list'
import { useToday } from '@/hooks/use-today'

function findProblem(item: PosItem, unit: Unit, option: SellUnit | undefined, quantity: string, isMissing: boolean){
    if(isMissing) return 'This item no longer exists'
    if(!option) return unit === item.unit ? 'This item has no price anymore' : `This item isn't sold per ${unitWord(unit)} anymore`
    const thousandths = toThousandths(quantity)
    if(thousandths === null || thousandths <= BigInt(0)) return 'Quantity must be a number like 12 or 2.5'
    const ownQuantity = toOwnQuantity(quantity, option.size)
    if(ownQuantity === null) return 'This quantity doesn\'t fit the unit'
    if(!item.hasStock || toThousandths(ownQuantity)! <= (toThousandths(item.onHand) ?? BigInt(0))) return null
    return `Only ${item.onHand} on hand${sizeText(option.size, item.unit) ? `, and this takes ${ownQuantity}` : ''}`
}

// Most people pay in cash
const startPayments: Payment[] = [{ method: cashKey, amount: '' }]

const unansweredMessage = 'No answer from the server, so this may already be sold. Try again to find out, it won\'t be sold twice.'

export default function PosScreen(){
    const { data, hasFailed, isLoading, reload } = useList<PosListData>(listKeys.pos)
    if(hasFailed) return <ListError isLoading={isLoading} onRetry={reload}/>
    if(!data) return <PosSkeleton/>
    // Another cashier in the same browser starts with an empty cart
    return <Suspense fallback={<PosSkeleton/>}><Register key={data.userId} {...data}/></Suspense>
}

function Register({ items: allItems, customers, locations, tax, userId, canOpenSales, canAddCustomer, shift, needsShift, canUseShifts, heldSales, paymentMethods }: PosListData){
    const showAmount = useAmounts()
    // Only there when the page was reloaded or left before the outcome was known
    const [unfinished] = useState(() => readUnfinishedSale(userId))
    // The items as they were when they were added. The prices and stock on screen come from the list, so they stay up to date.
    const [cart, setCart] = useState<{ item: PosItem, unit: Unit, quantity: string }[]>(() => unfinished?.checkout.lines.flatMap(({ itemId, unit, quantity }) => {
        const item = unfinished.items.find((item) => item.id === itemId)
        // One that was kept from before an item could have several units has none
        return item ? [{ item: { ...item, units: item.units ?? [] }, unit: unit ?? item.unit, quantity }] : []
    }) ?? [])
    // An unfinished sale stays where it was
    const [chosenLocationId, setChosenLocationId] = useState(() => unfinished?.checkout.locationId ?? readPosLocation())
    // The cash goes in the drawer of the shift, so that decides where this sells
    const locationId = shift ? shift.locationId : hasSeveralLocations(locations) ? chosenLocationId : locations[0]?.id
    const location = locations.find((location) => location.id === locationId)
    const items = allItems.map((item) => ({ ...item, onHand: location ? item.stock[location.id] ?? '0' : '0' }))
    const [customerId, setCustomerId] = useState<number | null>(unfinished?.checkout.customerId ?? null)
    const [chosenPayments, setPayments] = useState(unfinished?.checkout.payments ?? startPayments)
    const [isSplit, setIsSplit] = useState(chosenPayments.length > 1)
    const [message, setMessage] = useState(unfinished ? unansweredMessage : '')
    // Sent, but the answer never came. It may have been sold, so only this same checkout can be sent until that is known.
    const [unanswered, setUnanswered] = useState<Checkout | null>(unfinished?.checkout ?? null)
    const [completed, setCompleted] = useState<CompletedSale | null>(null)
    const [isPending, startCompleting] = useTransition()
    // Stays the same until the sale went through or was cleared, so trying again after losing the connection can't sell twice
    const checkoutKey = useRef<string>(null)
    const searchRef = useRef<HTMLInputElement>(null)
    const [saleCount, setSaleCount] = useState(0)
    const today = useToday()

    // Only forgotten once the cashier can see it. After leaving the page this doesn't run.
    useEffect(() => {
        if(completed) saveUnfinishedSale(userId, null)
    }, [completed, userId])

    const lines: CartLine[] = cart.map(({ item: added, unit, quantity }) => {
        const current = items.find((item) => item.id === added.id)
        const item = current ?? added
        // The stock can already be without what this sale took
        const option = getSellUnits(item).find((other) => other.unit === unit)
        return { item, unit, option, quantity, problem: unanswered ? null : findProblem(item, unit, option, quantity, !current) }
    })
    // Someone can delete the customer while the cart is open
    const customer = customers.find((customer) => customer.id === customerId)
    const isCustomerGone = customerId !== null && !customer && !unanswered
    const subtotal = lines.reduce((sum, { option, quantity }) => sum + (lineCents(quantity, option?.price ?? '') ?? BigInt(0)), BigInt(0))
    const { total, taxAmount } = addTax(subtotal, tax)
    // What was sent is paid at the prices of that moment, also when they changed since
    const payTotal = unanswered ? toCents(unanswered.total) ?? total : total
    // A method can be switched off while the cart is open. Until there is an answer, this shows what was sent.
    const usablePayments = unanswered ? unanswered.payments : chosenPayments.filter(({ method }) => paymentMethods.some(({ key }) => key === method))
    const payments = usablePayments.length > 0 ? usablePayments : startPayments
    // Without splitting, everything but cash pays the whole total
    const given = isSplit ? payments : payments.map(({ method, amount }) => ({ method, amount: method === cashKey ? amount : formatCents(payTotal) }))
    const settled = settlePayments(payTotal, given)
    const isLocked = isPending || unanswered !== null
    const isShiftMissing = needsShift && !shift
    const canComplete = location !== undefined && !isShiftMissing && lines.length > 0 && lines.every((line) => line.problem === null) && settled.problem === null && !isPending

    // What is out of stock can wait for the next delivery, but what can't be saved has to be corrected first
    const canHold = lines.length > 0 && !isLocked && !isCustomerGone && lines.every(({ item, quantity }) => (toThousandths(quantity) ?? BigInt(0)) > BigInt(0) && items.some((other) => other.id === item.id))

    const addItem = (item: PosItem, unit?: Unit) => {
        setMessage('')
        const line = cart.find((line) => line.item.id === item.id)
        // Changing the unit here would also change the price of what is in the cart already
        if(line && unit && line.unit !== unit) return `${item.name} is in the cart per ${unitWord(line.unit)} already, and a sale has each item in one unit. Change that unit in the cart to sell it per ${unitWord(unit)}.`
        setCart((cart) => cart.some((line) => line.item.id === item.id)
            ? cart.map((line) => line.item.id === item.id ? { ...line, quantity: changeQuantity(line.quantity, 1) } : line)
            : [...cart, { item, unit: unit ?? getSellUnits(item).at(0)?.unit ?? item.unit, quantity: '1' }])
    }
    const changeLocation = (id: string) => {
        if(id === '') return
        setMessage('')
        setChosenLocationId(Number(id))
        savePosLocation(Number(id))
    }
    const setQuantity = (itemId: number, quantity: string) => setCart((cart) => cart.map((line) => line.item.id === itemId ? { ...line, quantity } : line))
    const setUnit = (itemId: number, unit: Unit) => setCart((cart) => cart.map((line) => line.item.id === itemId ? { ...line, unit } : line))
    const removeItem = (itemId: number) => setCart((cart) => cart.filter((line) => line.item.id !== itemId))
    const clearCart = () => {
        checkoutKey.current = null
        setCart([])
        setCustomerId(null)
        setPayments(startPayments)
        setIsSplit(false)
        setMessage('')
    }

    const handleHeld = () => {
        clearCart()
        // Starts the search over too
        setSaleCount((count) => count + 1)
    }
    // From here on it is a sale like any other
    const resumeSale = (sale: HeldSale, heldItems: PosItem[]) => {
        clearCart()
        setCart(sale.lines.flatMap(({ itemId, unit, quantity }) => {
            const item = heldItems.find((item) => item.id === itemId)
            return item ? [{ item, unit, quantity }] : []
        }))
        setCustomerId(sale.customerId)
    }

    const handleComplete = () => {
        // Not sold as a walk-in without the cashier knowing
        if(isCustomerGone){
            setCustomerId(null)
            setMessage(customerGoneMessage)
            return
        }
        checkoutKey.current ??= crypto.randomUUID()
        const checkout = unanswered ?? {
            key: checkoutKey.current,
            cashierId: userId,
            locationId: location?.id ?? null,
            shiftId: shift?.id ?? null,
            customerId,
            date: today ?? '',
            lines: lines.map(({ item, unit, option, quantity }) => ({ itemId: item.id, unit, size: option?.size, quantity, price: option?.price ?? '' })),
            total: formatCents(total),
            taxAmount: formatCents(taxAmount),
            payments: given
        }
        saveUnfinishedSale(userId, { checkout, items: lines.map((line) => line.item) })
        startCompleting(async () => {
            setMessage('')
            try {
                const result = await completeSale(checkout)
                const isOtherCashier = !result.success && result.isOtherCashier
                // Nothing was sold. A sale of another cashier stays, for when they are back.
                // So does a newer sale, because this answer can come after leaving the page and selling again.
                if(!result.success && !isOtherCashier && readUnfinishedSale(userId)?.checkout.key === checkout.key) saveUnfinishedSale(userId, null)
                // Also after a refusal, because then something changed
                await refreshList(listKeys.pos)
                startCompleting(() => {
                    if(!isOtherCashier) setUnanswered(null)
                    if(result.success){
                        clearCart()
                        // Starts the search over too
                        setSaleCount((count) => count + 1)
                        setCompleted(result.sale)
                    } else {
                        if(result.isCustomerGone) setCustomerId(null)
                        setMessage(result.message)
                    }
                })
            } catch {
                startCompleting(() => {
                    setUnanswered(checkout)
                    setMessage(unansweredMessage)
                })
            }
        })
    }

    return(
        // Beside each other when there is room, which also depends on the sidebar
        <div className='@container flex flex-col gap-4'>
            {/* What is being paid for goes in the drawer it was started with */}
            <div inert={isLocked} className='contents'>
                <PosShift shift={shift} isNeeded={needsShift} canUse={canUseShifts} location={location} showLocation={hasSeveralLocations(locations)} hasCart={cart.length > 0}/>
            </div>
            {hasSeveralLocations(locations) && !shift && (
                <div inert={isLocked} className='max-w-md'>
                    <LocationField id='pos-location' label='Selling at' locations={locations} value={location ? String(location.id) : ''} onChange={changeLocation}>
                        {!location && <p className='text-sm text-muted-foreground'>Choose where you are selling first. This device remembers it.</p>}
                    </LocationField>
                </div>
            )}
            <div className='grid items-start gap-6 @2xl:grid-cols-[minmax(0,1fr)_20rem] @5xl:grid-cols-[minmax(0,1fr)_24rem]'>
                {/* What is being paid for can't change until the answer is there */}
                <div inert={isLocked} className='contents'>{location ? <PosItems key={saleCount} items={items} onAdd={addItem} searchRef={searchRef}/> : <div className='hidden @2xl:block'/>}</div>
                <section aria-label='Cart' inert={isPending} className='@2xl:sticky @2xl:top-4'>
                    <FormCard>
                        {/* Not a FormHeader, which has no room for both buttons beside the title here */}
                        <div className='flex items-center justify-between gap-2'>
                            <h1 className='font-heading font-medium'>New sale</h1>
                            <div className='flex gap-2'>
                                {location && <PosHold cart={canHold ? { locationId: location.id, customerId, lines: cart.map(({ item, unit, quantity }) => ({ itemId: item.id, unit, quantity })) } : null} onHeld={handleHeld} searchRef={searchRef}/>}
                                <Button type='button' size='sm' variant='ghost' disabled={(cart.length === 0 && customerId === null) || isLocked} onClick={clearCart}>Clear</Button>
                            </div>
                        </div>
                        {location && <PosHeldSales key={location.id} sales={heldSales.filter((sale) => sale.locationId === location.id)} locationId={location.id} items={items} customers={customers} tax={tax} hasCart={cart.length > 0 || customerId !== null} disabled={isLocked} onResume={resumeSale}/>}
                        <div inert={isLocked} className='contents'><PosCart lines={lines} onQuantityChange={setQuantity} onUnitChange={setUnit} onRemove={removeItem}/></div>
                        <dl className='grid gap-1 border-t pt-4 tabular-nums'>
                            {tax.mode === 'added' && (
                                <>
                                    <div className='flex justify-between'><dt>Subtotal</dt><dd>{showAmount(formatCents(subtotal))}</dd></div>
                                    <div className='flex justify-between'><dt>{taxLabel(tax)}</dt><dd>{showAmount(formatCents(taxAmount))}</dd></div>
                                </>
                            )}
                            <div className='flex justify-between text-lg font-medium'><dt>Total</dt><dd>{showAmount(formatCents(total))}</dd></div>
                            {tax.mode === 'included' && <div className='flex justify-between text-muted-foreground'><dt>Includes {taxLabel(tax)}</dt><dd>{showAmount(formatCents(taxAmount))}</dd></div>}
                        </dl>
                        <div inert={isLocked} className='contents'>
                            <PosCustomer customers={customers} value={customer?.id ?? null} onChange={setCustomerId} isDeleted={isCustomerGone} canAdd={canAddCustomer}/>
                        </div>
                        <div inert={isLocked} className='contents'><PosPayment total={payTotal} methods={paymentMethods} payments={payments} onChange={setPayments} isSplit={isSplit} onSplitChange={setIsSplit} settled={settled}/></div>
                        {message && <p role='alert' className='text-sm text-red-500'>{message}</p>}
                        {isShiftMissing && !unanswered && <p className='text-sm text-muted-foreground'>Selling needs an open shift.</p>}
                        <Button type='button' size='lg' disabled={unanswered ? isPending : !canComplete} onClick={handleComplete}>{isPending ? 'Completing...' : unanswered ? 'Try again' : 'Complete sale'}</Button>
                    </FormCard>
                </section>
            </div>
            <Dialog open={completed !== null} onOpenChange={(open) => { if(!open) setCompleted(null) }}>
                {completed && (
                    // Back to the search, ready for the next scan
                    <DialogContent showCloseButton={false} finalFocus={searchRef}>
                        <DialogHeader>
                            <DialogTitle>Sale #{completed.id} completed</DialogTitle>
                            <DialogDescription>{completed.isEarlier ? 'It already went through the first time, so nothing was sold twice.' : 'The stock is up to date.'}</DialogDescription>
                        </DialogHeader>
                        <dl className='grid gap-2 tabular-nums'>
                            <div className='flex justify-between'><dt>Total</dt><dd>{showAmount(completed.total)}</dd></div>
                            {completed.payments.length > 1 ? completed.payments.map(({ method, name, amount }) => <div key={method} className='flex justify-between gap-4'><dt className='min-w-0 wrap-anywhere'>{name}</dt><dd>{showAmount(amount)}</dd></div>)
                                : !completed.cash && <div className='flex justify-between gap-4'><dt>Paid with</dt><dd className='min-w-0 wrap-anywhere'>{completed.payments[0].name}</dd></div>}
                            {completed.cash && (
                                <>
                                    <div className='flex justify-between'><dt>{completed.payments.length > 1 ? 'Cash received' : 'Received'}</dt><dd>{showAmount(completed.cash.received)}</dd></div>
                                    <div className='flex justify-between text-2xl font-medium'><dt>Change</dt><dd>{showAmount(completed.cash.change)}</dd></div>
                                </>
                            )}
                        </dl>
                        <DialogFooter>
                            {canOpenSales && <Button variant='outline' nativeButton={false} render={<Link href={`/sale/${completed.id}`}/>}>View sale</Button>}
                            <PrintReceiptButton type='sale' id={completed.id}/>
                            <Button type='button' autoFocus onClick={() => setCompleted(null)}>New sale</Button>
                        </DialogFooter>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    )
}
