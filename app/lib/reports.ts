import 'server-only'
import { and, asc, eq, ne, sql, type SQL } from 'drizzle-orm'
import { db } from '@/db/index'
import { itemTable, locationTable, purchaseOrderLineTable, receiptLineTable, receiptTable, returnLineTable, returnTable, saleLineTable, saleTable, stockEntryTable } from '@/db/schema'
import { getLocationOptions, verifyPageAccess, type Transaction } from './dal'
import { units, type Unit } from './item-options'
import { reportRoute, type LineGroup, type ReportColumn, type ReportName, type ReportQuery } from './report-options'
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
    totals: { label: string, value: string, type: ReportColumn['type'] }[]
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

const loadTotals = async <T extends Record<string, string>>(tx: Transaction, query: SQL) => (await tx.execute<T>(query, 'objects'))[0]

// Sales and purchases are both lines with an item, a quantity and an amount. source has those as "lines", and documents is what their documents are called.
async function loadLines(tx: Transaction, { query, limit }: ReportOptions, source: SQL, documents: string): Promise<Report> {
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
    const { rows, rowCount } = await loadRows(tx, { source, cells: [...cells, count, total], rest, limit })
    const totals = await loadTotals<{ count: string, amount: string }>(tx, sql`${source} select ${count} as count, ${toAmount(sql`coalesce(sum(l.amount), 0)`)} as amount from lines l`)

    return {
        columns: [...columns, quantity(documents), amount('Amount')],
        rows: group === 'item' ? rows.map(([name, sku, sum, unit, ...others]) => [name, sku, sum, unitLabel(unit), ...others]) : rows,
        rowCount,
        totals: [{ label: documents, value: totals.count, type: 'quantity' }, { label: 'Amount', value: totals.amount, type: 'amount' }]
    }
}

const loadSales: LoadReport = async (tx, options) => {
    const { query, items, hasEveryItem } = options
    const isIncluded = all(isInPeriod(sql`s.date`, query), isAtLocation(sql`s.location_id`, query))
    // What came back counts on the day and at the location it came back, so earlier periods stay the same
    const isReturned = all(isInPeriod(sql`r.date`, query), isAtLocation(sql`r.location_id`, query))
    // Rounded for each line, like in the POS. Returns are below zero, and have no document because they are not sales.
    const source = sql`with lines as (
        select l.item_id, l.sale_id as document_id, s.date, l.quantity, round(l.quantity * l.price, 2) as amount
        from ${saleLineTable} l join ${saleTable} s on s.id = l.sale_id join ${itemTable} on "items"."id" = l.item_id
        where ${all(items, isIncluded)}
        union all
        select l.item_id, null, r.date, -b.quantity, -b.amount
        from ${returnLineTable} b join ${returnTable} r on r.id = b.return_id join ${saleLineTable} l on l.id = b.sale_line_id join ${itemTable} on "items"."id" = l.item_id
        where ${all(items, isReturned)}
    )`
    const report = await loadLines(tx, options, source, 'Sales')

    const { returns, returned, sold } = await loadTotals<{ returns: string, returned: string, sold: string }>(tx, sql`${source} select (count(*) filter (where l.document_id is null))::text as returns,
        ${toAmount(sql`coalesce(-sum(l.amount) filter (where l.document_id is null), 0)`)} as returned, ${toAmount(sql`coalesce(sum(l.amount) filter (where l.document_id is not null), 0)`)} as sold from lines l`)
    // Goes by the lines, because something that costs almost nothing can be returned for 0.00
    if(returns !== '0') report.totals.splice(1, 0, { label: 'Sold', value: sold, type: 'amount' }, { label: 'Returned', value: returned, type: 'amount' })

    // Tax that is included is in the prices already. Tax on top is for a whole sale, so it can't be split over some of the items.
    if(hasEveryItem){
        const { tax } = await loadTotals<{ tax: string }>(tx, sql`select ${toAmount(sql`
            (select coalesce(sum(s.tax_amount), 0) from ${saleTable} s where s.tax_mode = 'added' and ${isIncluded})
            - (select coalesce(sum(r.tax_amount), 0) from ${returnTable} r join ${saleTable} s on s.id = r.sale_id where s.tax_mode = 'added' and ${isReturned})`)} as tax`)
        if(Number(tax) !== 0) report.totals.push({ label: 'Tax added on top', value: tax, type: 'amount' })
    }
    return report
}

// What was received, because what is only ordered may never arrive
const loadPurchases: LoadReport = (tx, options) => loadLines(tx, options, sql`with lines as (
    select l.item_id, r.receipt_id as document_id, d.date, r.quantity, round(r.quantity * l.cost, 2) as amount
    from ${receiptLineTable} r join ${receiptTable} d on d.id = r.receipt_id join ${purchaseOrderLineTable} l on l.id = r.order_line_id join ${itemTable} on "items"."id" = l.item_id
    where ${all(options.items, isInPeriod(sql`d.date`, options.query), isAtLocation(sql`d.location_id`, options.query))}
)`, 'Deliveries')

const loadValue: LoadReport = async (tx, { query, items, limit }) => {
    // From is left out, because stock is everything that happened up to a day
    const period = { ...query, from: null }
    // The cost is from the newest delivery to any location. It says what the item costs, wherever it is now.
    const source = sql`with stock as (
        select e.item_id, sum(e.quantity) as quantity from ${stockEntryTable} e join ${itemTable} on "items"."id" = e.item_id
        where ${all(items, isInPeriod(sql`e.date`, period), isAtLocation(sql`e.location_id`, query))} group by e.item_id having sum(e.quantity) <> 0
    ), costs as (
        select distinct on (l.item_id) l.item_id, l.cost from ${receiptLineTable} r join ${receiptTable} d on d.id = r.receipt_id join ${purchaseOrderLineTable} l on l.id = r.order_line_id
        where ${isInPeriod(sql`d.date`, period)} order by l.item_id, d.date desc, d.id desc
    ), rows as (
        select i.id, i.name, i.sku, i.unit, i.price, s.quantity, c.cost, round(s.quantity * c.cost, 2) as cost_value, round(s.quantity * i.price, 2) as price_value
        from stock s join ${itemTable} i on i.id = s.item_id left join costs c on c.item_id = s.item_id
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

const loaders: Record<ReportName, LoadReport> = { sales: loadSales, purchases: loadPurchases, value: loadValue, history: loadHistory }

export async function getReport(query: ReportQuery, limit: number | null){
    const { itemFilter } = await verifyPageAccess(reportRoute)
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
    const [items, categories, locations] = await Promise.all([
        db.select({ id: itemTable.id, name: itemTable.name, sku: itemTable.sku }).from(itemTable).where(itemFilter).orderBy(asc(itemTable.name), asc(itemTable.id)),
        db.selectDistinct({ name: itemTable.category }).from(itemTable).where(and(itemFilter, ne(itemTable.category, ''))).orderBy(asc(itemTable.category)),
        getLocationOptions()
    ])
    return { items, categories: categories.map((category) => category.name), locations }
}
