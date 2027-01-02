import { billRoute } from './bill-options'
import type { PageIconName } from './page-icons'

type Figure = { label: string, icon: PageIconName, route: string }

// What a section of the dashboard can show besides the list of a page. The key is what gets saved in dashboard_sections.figure, so don't rename keys that are in use.
// route is the page a figure belongs to. Only those who can open that page see it.
export const figures = {
    sales_today: { label: 'Today\'s sales', icon: 'cash', route: '/report' },
    best_sellers: { label: 'Best sellers', icon: 'star', route: '/report' },
    open_orders: { label: 'Open purchase orders', icon: 'truck', route: '/purchase' },
    orders_to_approve: { label: 'Orders to approve', icon: 'truck', route: '/purchase' },
    bills_to_pay: { label: 'Bills to pay', icon: 'file', route: billRoute },
    stock_value: { label: 'Stock value', icon: 'box', route: '/report' }
} satisfies Record<string, Figure>

export type FigureName = keyof typeof figures

export const figureNames = Object.keys(figures) as FigureName[]

export const isFigureName = (name: string): name is FigureName => figureNames.some((figureName) => figureName === name)

// The same page can have a list and several figures, so a section is known by both. figure is empty for the list.
export type SectionSource = { pageId: number, figure: string }

export const sectionKey = ({ pageId, figure }: SectionSource) => figure === '' ? String(pageId) : `${pageId}-${figure}`

// How a section is called without a title of its own
export const sectionName = (figure: string, page: { name: string }) => isFigureName(figure) ? figures[figure].label : page.name

export const bestSellerCount = 10

// The key is what the browser remembers
export const bestSellerPeriods = {
    last_7: { label: 'Last 7 days' },
    last_30: { label: 'Last 30 days' },
    month: { label: 'This month' },
    year: { label: 'This year' }
}

export type BestSellerPeriod = keyof typeof bestSellerPeriods

export const bestSellerPeriodNames = Object.keys(bestSellerPeriods) as BestSellerPeriod[]

export const defaultBestSellerPeriod: BestSellerPeriod = 'last_30'
