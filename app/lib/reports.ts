import 'server-only'
import { redirect } from 'next/navigation'
import { and, asc, eq, ne, sql, type SQL } from 'drizzle-orm'
import { db } from '@/db/index'
import { expenseCategoryTable, expenseTable, itemTable, locationTable, purchaseOrderLineTable, receiptLineTable, receiptTable, returnLineTable, returnTable, saleLineTable, saleTable, stockBatchLineTable, stockBatchTable, stockEntryTable } from '@/db/schema'
import { itemBarcodes } from './barcodes'
import { getLocationOptions, getPageAccess, verifyPageAccess, type Transaction } from './dal'
import { expenseRoute } from './expense-options'
import { units, type Unit } from './item-options'
import { reportRoute, type ExpenseGroup, type LineGroup, type ReportColumn, type ReportName, type ReportQuery } from './report-options'
import { stockEntryTypes, type StockEntryType } from './stock-options'

// Postgres adds everything up, because numbers in JavaScript can't hold every amount exactly

// A cell is null when there is nothing to show, like the cost of an item that was never received
type Cells = (string | null)[]

export type Report = {
    columns: ReportColumn[]
    rows: Cells[]
    // With the ones past the limit
    rowCount: number
    // Of all rows, also the ones past the limit
    totals: { label: string, value: string | null, type: ReportColumn['type'] }[]
}

type ReportOptions = {
    query: ReportQuery
    // Which items it is about
    items: SQL
    // Whether that is all of them, so amounts of whole sales fit too
    hasEveryItem: boolean
    // Null for every row
    limit: number | null
}

type LoadReport = (tx: Transaction, options: ReportOptions) => Promise<Report>

const text = (label: string): ReportColumn => ({ label, type: 'text' })
const quantity = (label: string): ReportColumn => ({ label, type: 'quantity' })
const amount = (label: string): ReportColumn => ({ label, type: 'amount' })

const all = (...conditions: (SQL | undefined)[]) => and(...conditions) ?? sql`true`

const toText = (number: SQL) => sql`trim_scale(${number})::text`
const toAmount = (number: SQL) => sql`(${number})::numeric(30, 2)::text`

const unitLabel = (unit: string | null) => unit && units[unit as Unit].label

const isInPeriod = (date: SQL, { from, to }: ReportQuery) => all(from === null ? undefined : sql`${date} >= ${from}`, to === null ? undefined : sql`${date} <= ${to}`)
const isAtLocation = (locationId: SQL, { locationId: chosen }: ReportQuery) => chosen === null ? undefined : sql`${locationId} = ${chosen}`

// source is a with clause, cells the columns of a row, and rest what comes after them
async function loadRows(tx: Transaction, { source, cells, rest, limit }: { source: SQL, cells: SQL[], rest: SQL, limit: number | null }){
    const rows = await tx.execute<{ cells: Cells, total: number }>(sql`${source} select json_build_array(${sql.join(cells, sql`, `)}) as cells, (count(*) over ())::int as total ${rest} limit ${limit}`, 'objects')
    return { rows: rows.map((row) => row.cells), rowCount: rows[0]?.total ?? 0 }
}

const loadTotals = async <T extends Record<string, string | null>>(tx: Transaction, query: SQL) => (await tx.execute<T>(query, 'objects'))[0]

// Sales and purchases are both lines with an item, a quantity and an amount. source has those as "lines", and documents is what their documents are called. more is for columns after the amount.
async function loadLines(tx: Transaction, { query, limit }: ReportOptions, source: SQL, documents: string, more: { column: ReportColumn, cell: SQL }[] = []): Promise<Report> {
    const group = query.group as LineGroup
    const count = sql`count(distinct l.document_id)::text`
    const total = toAmount(sql`sum(l.amount)`)
    const items = sql`from lines l join ${itemTable} i on i.id = l.item_id`
    const byAmount = sql`order by sum(l.amount) desc`
    const month = sql`to_char(l.date, 'YYYY-MM')`

    const groups: Record<LineGroup, { columns: ReportColumn[], cells: SQL[], rest: SQL }> = {
        item: {
            columns: [text('Item'), text('SKU'), quantity('Quantity'), text('Unit')],
            cells: [sql`i.name`, sql`i.sku`, toText(sql`sum(l.quantity)`), sql`i.unit`],
            rest: sql`${items} group by i.id ${byAmount}, i.name, i.id`
        },
        category: { columns: [text('Category')], cells: [sql`coalesce(nullif(i.category, ''), 'No category')`], rest: sql`${items} group by i.category ${byAmount}, i.category` },
        day: { columns: [text('Day')], cells: [sql`l.date::text`], rest: sql`from lines l group by l.date order by l.date desc` },
        month: { columns: [text('Month')], cells: [month], rest: sql`from lines l group by ${month} order by ${month} desc` }
    }
    const { columns, cells, rest } = groups[group]
    const { rows, rowCount } = await loadRows(tx, { source, cells: [...cells, count, total, ...more.map(({ cell }) => cell)], rest, limit })
    const totals = await loadTotals<{ count: string, amount: string }>(tx, sql`${source} select ${count} as count, ${toAmount(sql`coalesce(sum(l.amount), 0)`)} as amount from lines l`)

    return {
        columns: [...columns, quantity(documents), amount('Amount'), ...more.map(({ column }) => column)],
        rows: group === 'item' ? rows.map(([name, sku, sum, unit, ...others]) => [name, sku, sum, unitLabel(unit), ...others]) : rows,
        rowCount,
        totals: [{ label: documents, value: totals.count, type: 'quantity' }, { label: 'Amount', value: totals.amount, type: 'amount' }]
    }
}

// What was sold and what came back, as "lines" with their cost and the tax that is in the prices
function selectSoldLines({ query, items }: Pick<ReportOptions, 'query' | 'items'>){
    const isIncluded = all(isInPeriod(sql`s.date`, query), isAtLocation(sql`s.location_id`, query))
    // What came back counts on the day and at the location it came back, so earlier periods stay the same
    const isReturned = all(isInPeriod(sql`r.date`, query), isAtLocation(sql`r.location_id`, query))
    // The tax that is in the prices belongs to a whole sale or return. Each line gets its part of it, so that these add up to exactly that.
    const taxPart = (tax: SQL, order: SQL, document: SQL) => {
        const upTo = sql`sum(d.amount) over (partition by ${document} order by ${order})`
        const whole = sql`nullif(sum(d.amount) over (partition by ${document}), 0)`
        return sql`coalesce(round(${tax} * ${upTo} / ${whole}, 2) - round(${tax} * (${upTo} - d.amount) / ${whole}, 2), 0)`
    }
    // What the batches cost that an entry took or put back. Null when one of them isn't known, or when there is no entry.
    const batchCost = (isEntry: SQL) => sql`(select case when bool_and(b.cost is not null) then round(sum(l.quantity * b.cost), 2) end
        from ${stockEntryTable} e join ${stockBatchLineTable} l on l.entry_id = e.id join ${stockBatchTable} b on b.entry_id = l.batch_id where ${isEntry})`
    const soldCost = sql`coalesce(-${batchCost(sql`e.sale_id = d.sale_id and e.item_id = d.item_id`)}, round(d.sold * d.cost, 2))`
    // Rounded for each line, like in the POS. Returns are below zero, and have no document because they are not sales.
    // What doesn't go back in stock, like something damaged, keeps its cost.
    // Goes by everything that went back in stock so far, like calculateRefund. Rounding each return by itself could leave a cent of a sale that came back completely.
    const restockedCost = sql`(select round(sum(l.quantity * b.cost), 2) - coalesce(round(sum(l.quantity * b.cost) filter (where e.return_id < d.return_id), 2), 0)
        from ${stockEntryTable} e join ${returnTable} p on p.id = e.return_id join ${stockBatchLineTable} l on l.entry_id = e.id join ${stockBatchTable} b on b.entry_id = l.batch_id
        where p.sale_id = d.sale_id and e.item_id = d.item_id and e.return_id <= d.return_id)`
    // Quantities are in the unit of the item, so what was sold in different units can be added up. Amounts go by the unit it was sold in.
    return sql`with sold as (
        select d.item_id, d.sale_id as document_id, d.date, d.sold as quantity, d.amount, ${taxPart(sql`d.tax`, sql`d.position, d.id`, sql`d.sale_id`)} as tax, ${soldCost} as cost
        from (select l.*, l.quantity * l.unit_size as sold, s.date, round(l.quantity * l.price, 2) as amount, case when s.tax_mode = 'included' then s.tax_amount else 0 end as tax
            from ${saleLineTable} l join ${saleTable} s on s.id = l.sale_id where ${isIncluded}) d
    ), returned as (
        select d.item_id, null::int as document_id, d.date, -d.quantity as quantity, -d.amount as amount, -${taxPart(sql`d.tax`, sql`d.id`, sql`d.return_id`)} as tax,
            case when ${soldCost} is null then null when d.is_restocked then -${restockedCost} else 0 end as cost
        from (select l.id, l.sale_id, l.item_id, l.quantity * l.unit_size as sold, l.cost, r.date, b.return_id, b.quantity * l.unit_size as quantity, b.amount, b.is_restocked, case when s.tax_mode = 'included' then r.tax_amount else 0 end as tax
            from ${returnLineTable} b join ${returnTable} r on r.id = b.return_id join ${saleLineTable} l on l.id = b.sale_line_id join ${saleTable} s on s.id = l.sale_id where ${isReturned}) d
    ), lines as (
        select l.* from (select * from sold union all select * from returned) l join ${itemTable} on "items"."id" = l.item_id where ${items}
    )`
}

// Of the lines above. Without what has no known cost, because that isn't all profit.
const soldCosts = sql`sum(l.cost)`
const soldProfit = sql`sum(l.amount - l.tax - l.cost)`
const unknownCosts = sql`(count(*) filter (where l.cost is null))::text as unknown, ${toAmount(sql`coalesce(sum(l.amount) filter (where l.cost is null), 0)`)} as unknown_amount`

const loadSales: LoadReport = async (tx, options) => {
    const { query, hasEveryItem } = options
    const source = selectSoldLines(options)
    const report = await loadLines(tx, options, source, 'Sales', [{ column: amount('Cost'), cell: toAmount(soldCosts) }, { column: amount('Profit'), cell: toAmount(soldProfit) }])

    const { returns, returned, sold } = await loadTotals<{ returns: string, returned: string, sold: string }>(tx, sql`${source} select (count(*) filter (where l.document_id is null))::text as returns,
        ${toAmount(sql`coalesce(-sum(l.amount) filter (where l.document_id is null), 0)`)} as returned, ${toAmount(sql`coalesce(sum(l.amount) filter (where l.document_id is not null), 0)`)} as sold from lines l`)
    // Goes by the lines, because something that costs almost nothing can be returned for 0.00
    if(returns !== '0') report.totals.splice(1, 0, { label: 'Sold', value: sold, type: 'amount' }, { label: 'Returned', value: returned, type: 'amount' })

    const known = await loadTotals<{ tax: string, cost: string | null, profit: string | null, unknown: string, unknown_amount: string }>(tx, sql`${source} select ${toAmount(sql`coalesce(sum(l.tax), 0)`)} as tax,
        ${toAmount(soldCosts)} as cost, ${toAmount(soldProfit)} as profit, ${unknownCosts} from lines l`)
    if(Number(known.tax) !== 0) report.totals.push({ label: 'Tax in the amount', value: known.tax, type: 'amount' })
    report.totals.push({ label: 'Cost', value: known.cost, type: 'amount' }, { label: 'Profit', value: known.profit, type: 'amount' })
    if(known.unknown !== '0') report.totals.push({ label: 'Without a known cost', value: known.unknown_amount, type: 'amount' })

    // Tax that is included is in the prices already. Tax on top is for a whole sale, so it can't be split over some of the items.
    if(hasEveryItem){
        const isIncluded = all(isInPeriod(sql`s.date`, query), isAtLocation(sql`s.location_id`, query))
        const isReturned = all(isInPeriod(sql`r.date`, query), isAtLocation(sql`r.location_id`, query))
        const { tax } = await loadTotals<{ tax: string }>(tx, sql`select ${toAmount(sql`
            (select coalesce(sum(s.tax_amount), 0) from ${saleTable} s where s.tax_mode = 'added' and ${isIncluded})
            - (select coalesce(sum(r.tax_amount), 0) from ${returnTable} r join ${saleTable} s on s.id = r.sale_id where s.tax_mode = 'added' and ${isReturned})`)} as tax`)
        if(Number(tax) !== 0) report.totals.push({ label: 'Tax added on top', value: tax, type: 'amount' })
    }
    return report
}

// What was received, because what is only ordered may never arrive
const loadPurchases: LoadReport = (tx, options) => loadLines(tx, options, sql`with lines as (
    select l.item_id, r.receipt_id as document_id, d.date, r.quantity * l.unit_size as quantity, round(r.quantity * l.cost, 2) as amount
    from ${receiptLineTable} r join ${receiptTable} d on d.id = r.receipt_id join ${purchaseOrderLineTable} l on l.id = r.order_line_id join ${itemTable} on "items"."id" = l.item_id
    where ${all(options.items, isInPeriod(sql`d.date`, options.query), isAtLocation(sql`d.location_id`, options.query))}
)`, 'Deliveries')

// Without the item and location, because expenses have none
const loadExpenses: LoadReport = async (tx, { query, hasEveryItem, limit }) => {
    const { category, from, to } = query
    const isIncluded = all(
        isInPeriod(sql`e.date`, query),
        category === null ? undefined : sql`c.name = ${category}`,
        from !== null && to !== null && from > to ? sql`false` : undefined
    )
    const source = sql`from ${expenseTable} e join ${expenseCategoryTable} c on c.id = e.category_id where ${isIncluded}`
    const month = sql`to_char(e.date, 'YYYY-MM')`
    const groups: Record<ExpenseGroup, { label: string, cell: SQL, rest: SQL }> = {
        category: { label: 'Category', cell: sql`c.name`, rest: sql`${source} group by c.id order by sum(e.amount) desc, c.name` },
        day: { label: 'Day', cell: sql`e.date::text`, rest: sql`${source} group by e.date order by e.date desc` },
        month: { label: 'Month', cell: month, rest: sql`${source} group by ${month} order by ${month} desc` }
    }
    const { label, cell, rest } = groups[query.group as ExpenseGroup]
    const { rows, rowCount } = await loadRows(tx, { source: sql``, cells: [cell, sql`count(*)::text`, toAmount(sql`sum(e.amount)`)], rest, limit })
    const { spent } = await loadTotals<{ spent: string }>(tx, sql`select ${toAmount(sql`coalesce(sum(e.amount), 0)`)} as spent ${source}`)
    const report: Report = { columns: [text(label), quantity('Expenses'), amount('Amount')], rows, rowCount, totals: [{ label: 'Expenses', value: spent, type: 'amount' }] }

    // The profit is of everything that was sold, so it only fits next to every expense
    if(!hasEveryItem) return report
    const lines = selectSoldLines({ query: { ...query, locationId: null }, items: from !== null && to !== null && from > to ? sql`false` : sql`true` })
    const sales = await loadTotals<{ profit: string, left: string, unknown: string, unknown_amount: string }>(tx, sql`${lines} select ${toAmount(sql`coalesce(${soldProfit}, 0)`)} as profit,
        ${toAmount(sql`coalesce(${soldProfit}, 0) - ${spent}::numeric`)} as left, ${unknownCosts} from lines l`)
    report.totals.push({ label: 'Profit on sales', value: sales.profit, type: 'amount' }, { label: 'Left after expenses', value: sales.left, type: 'amount' })
    if(sales.unknown !== '0') report.totals.push({ label: 'Sales without a known cost', value: sales.unknown_amount, type: 'amount' })
    return report
}

const loadValue: LoadReport = async (tx, { query, items, limit }) => {
    // From is left out, because stock is everything that happened up to a day
    const period = { ...query, from: null }
    // What is left of each batch, with what that batch cost. The cost of one unit is the average of those.
    const source = sql`with batches as (
        select b.item_id, b.cost, sum(l.quantity) as quantity
        from ${stockBatchTable} b join ${itemTable} on "items"."id" = b.item_id join ${stockBatchLineTable} l on l.batch_id = b.entry_id join ${stockEntryTable} e on e.id = l.entry_id
        where ${all(items, isInPeriod(sql`e.date`, period), isAtLocation(sql`e.location_id`, query))} group by b.entry_id having sum(l.quantity) <> 0
    ), stock as (
        select item_id, sum(quantity) as quantity, case when bool_and(cost is not null) then sum(quantity * cost) end as value from batches group by item_id having sum(quantity) <> 0
    ), rows as (
        select i.id, i.name, i.sku, i.unit, i.price, s.quantity, round(s.value / s.quantity, 2) as cost, round(s.value, 2) as cost_value, round(s.quantity * i.price, 2) as price_value
        from stock s join ${itemTable} i on i.id = s.item_id
    )`
    const { rows, rowCount } = await loadRows(tx, {
        source,
        cells: [sql`name`, sql`sku`, toText(sql`quantity`), sql`unit`, sql`cost::text`, sql`cost_value::text`, sql`price::text`, sql`price_value::text`],
        rest: sql`from rows order by cost_value desc nulls last, name, id`,
        limit
    })
    const totals = await loadTotals<{ cost: string, price: string, without_cost: string, without_price: string }>(tx, sql`${source} select
        ${toAmount(sql`coalesce(sum(cost_value), 0)`)} as cost, ${toAmount(sql`coalesce(sum(price_value), 0)`)} as price,
        (count(*) filter (where cost is null))::text as without_cost, (count(*) filter (where price is null))::text as without_price from rows`)

    return {
        columns: [text('Item'), text('SKU'), quantity('On hand'), text('Unit'), amount('Cost'), amount('Value at cost'), amount('Price'), amount('Value at price')],
        rows: rows.map(([name, sku, onHand, unit, ...amounts]) => [name, sku, onHand, unitLabel(unit), ...amounts]),
        rowCount,
        totals: [
            { label: 'Value at cost', value: totals.cost, type: 'amount' },
            { label: 'Value at price', value: totals.price, type: 'amount' },
            // These are left out of the values
            ...(totals.without_cost === '0' ? [] : [{ label: 'Items without a cost', value: totals.without_cost, type: 'quantity' as const }]),
            ...(totals.without_price === '0' ? [] : [{ label: 'Items without a price', value: totals.without_price, type: 'quantity' as const }])
        ]
    }
}

const loadEntries: LoadReport = async (tx, { query, items, limit }) => {
    const { rows, rowCount } = await loadRows(tx, {
        source: sql``,
        cells: [sql`e.date::text`, sql`"items"."name"`, sql`"items"."sku"`, sql`p.name`, sql`e.type`, toText(sql`e.quantity`), sql`"items"."unit"`, sql`e.reason`],
        rest: sql`from ${stockEntryTable} e join ${itemTable} on "items"."id" = e.item_id join ${locationTable} p on p.id = e.location_id
            where ${all(items, isInPeriod(sql`e.date`, query), isAtLocation(sql`e.location_id`, query))} order by e.date desc, e.id desc`,
        limit
    })
    return {
        columns: [text('Date'), text('Item'), text('SKU'), text('Location'), text('Type'), quantity('Quantity'), text('Unit'), text('Reason')],
        rows: rows.map(([date, name, sku, location, type, change, unit, reason]) => [date, name, sku, location, stockEntryTypes[type as StockEntryType].label, change, unitLabel(unit), reason]),
        rowCount,
        totals: [{ label: 'Entries', value: String(rowCount), type: 'quantity' }]
    }
}

const loadHistory: LoadReport = async (tx, options) => {
    if(options.query.group === 'entry') return loadEntries(tx, options)
    const { query, items, limit } = options
    const isBefore = query.from === null ? sql`false` : sql`e.date < ${query.from}`
    // Moving stock from one location to another only changes something for each of them
    const isChange = query.locationId === null ? sql`not (${isBefore}) and e.transfer_id is null` : sql`not (${isBefore})`
    const { rows, rowCount } = await loadRows(tx, {
        source: sql`with changes as (
            select e.item_id, coalesce(sum(e.quantity) filter (where ${isBefore}), 0) as at_start,
                coalesce(sum(e.quantity) filter (where e.quantity > 0 and ${isChange}), 0) as came_in, coalesce(-sum(e.quantity) filter (where e.quantity < 0 and ${isChange}), 0) as went_out,
                sum(e.quantity) as at_end
            from ${stockEntryTable} e join ${itemTable} on "items"."id" = e.item_id
            where ${all(items, isInPeriod(sql`e.date`, { ...query, from: null }), isAtLocation(sql`e.location_id`, query))} group by e.item_id
        )`,
        cells: [sql`i.name`, sql`i.sku`, toText(sql`c.at_start`), toText(sql`c.came_in`), toText(sql`c.went_out`), toText(sql`c.at_end`), sql`i.unit`],
        // Without items that were gone before the period
        rest: sql`from changes c join ${itemTable} i on i.id = c.item_id where c.at_start <> 0 or c.came_in <> 0 or c.went_out <> 0 order by i.name, i.id`,
        limit
    })
    return {
        columns: [text('Item'), text('SKU'), quantity('At start'), quantity('In'), quantity('Out'), quantity('At end'), text('Unit')],
        rows: rows.map((cells) => [...cells.slice(0, -1), unitLabel(cells[cells.length - 1])]),
        rowCount,
        // Adding up pieces and kilograms means nothing
        totals: [{ label: 'Items', value: String(rowCount), type: 'quantity' }]
    }
}

const loaders: Record<ReportName, LoadReport> = { sales: loadSales, purchases: loadPurchases, expenses: loadExpenses, value: loadValue, history: loadHistory }

// Reports alone isn't enough, because expenses can have salaries in them
const canSeeExpenses = async() => (await getPageAccess(expenseRoute))?.records === 'all'

export async function getReport({ itemId: chosenItemId, ...chosen }: ReportQuery, limit: number | null){
    const { itemFilter } = await verifyPageAccess(reportRoute)
    if(chosen.report === 'expenses' && !await canSeeExpenses()) redirect('/dashboard')
    // Expenses are not about items
    const query: ReportQuery = { ...chosen, itemId: chosen.report === 'expenses' ? null : chosenItemId }
    const { itemId, category, from, to } = query
    const items = all(
        itemFilter,
        itemId === null ? undefined : eq(itemTable.id, itemId),
        category === null ? undefined : eq(itemTable.category, category),
        // Nothing happened in a period that ends before it starts
        from !== null && to !== null && from > to ? sql`false` : undefined
    )
    const hasEveryItem = itemFilter === undefined && itemId === null && category === null
    // From one moment, so the totals always match the rows
    return db.transaction((tx) => loaders[query.report](tx, { query, items, hasEveryItem, limit }), { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

// What the filters can choose from
export async function getReportOptions(){
    const { itemFilter } = await verifyPageAccess(reportRoute)
    const [items, categories, locations, expenseCategories] = await Promise.all([
        db.select({ id: itemTable.id, name: itemTable.name, sku: itemTable.sku, barcodes: itemBarcodes }).from(itemTable).where(itemFilter).orderBy(asc(itemTable.name), asc(itemTable.id)),
        db.selectDistinct({ name: itemTable.category }).from(itemTable).where(and(itemFilter, ne(itemTable.category, ''))).orderBy(asc(itemTable.category)),
        getLocationOptions(),
        // Null for who can't see every expense
        canSeeExpenses().then((canSee) => canSee ? db.select({ name: expenseCategoryTable.name }).from(expenseCategoryTable).orderBy(asc(sql`lower(${expenseCategoryTable.name})`)) : null)
    ])
    return { items, categories: categories.map((category) => category.name), locations, expenseCategories: expenseCategories?.map((category) => category.name) ?? null }
}
