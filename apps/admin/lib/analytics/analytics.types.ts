import type { OverviewKpi } from './overview.types'

/** `/analytics`. Periods and order rules are the overview's. */
export const ANALYTICS_TABS = ['sales', 'customers', 'products', 'stores', 'categories', 'growth'] as const
export type AnalyticsTab = (typeof ANALYTICS_TABS)[number]

/** One chart bucket: distinct buyers with a counted order in it. */
export interface BuyerPoint {
  label: string
  /** Their first counted order ever is in this bucket. */
  new: number
  returning: number
}

export interface BuyerAnalytics {
  /** Distinct buyers with a counted order in the period. */
  buyers: OverviewKpi
  /** Buyers whose first counted order ever is in the period. */
  newBuyers: OverviewKpi
  returningBuyers: OverviewKpi
  /** EGP per distinct buyer. */
  revenuePerBuyer: OverviewKpi
  points: BuyerPoint[]
}

export type StockState = 'untracked' | 'out' | 'low' | 'in'

export interface TopProduct {
  id: string
  name: string
  storeId: string | null
  storeName: string | null
  revenue: number
  orders: number
  units: number
  /** Null when the product doesn't track stock. */
  stock: number | null
}

export interface TopStore {
  id: string
  name: string
  sellerName: string | null
  gmv: OverviewKpi
  orders: number
  averageOrder: number
  /** Delivered ÷ (delivered + returned); null when nothing finished shipping. */
  deliveryRate: number | null
}

export interface CategorySales {
  id: string | null
  name: string
  revenue: OverviewKpi
  /** Active products now. */
  products: number
  /** Share of all item sales in the period, percent. */
  share: number
}
