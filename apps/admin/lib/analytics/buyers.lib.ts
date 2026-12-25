import { toNumber } from './analytics.lib'
import { kpi, periodBuckets } from './overview.lib'
import type { BuyerAnalytics, BuyerPoint, StockState } from './analytics.types'
import type { OverviewPeriod } from './overview.types'

/** One zero-filled point per bucket. */
export function fillBuyerPoints (
  period: OverviewPeriod,
  rows: Array<{ i?: unknown, new_buyers?: unknown, returning_buyers?: unknown }>
): BuyerPoint[] {
  const byIndex = new Map(rows.map((row) => [toNumber(row.i), row]))
  return periodBuckets(period).map((label, i) => ({
    label,
    new: toNumber(byIndex.get(i)?.new_buyers),
    returning: toNumber(byIndex.get(i)?.returning_buyers)
  }))
}

function buyerWindow (row: Record<string, unknown>, window: 'cur' | 'prev') {
  const buyers = toNumber(row[`buyers_${window}`])
  const fresh = toNumber(row[`new_buyers_${window}`])
  const revenue = toNumber(row[`revenue_${window}`])
  return {
    buyers,
    fresh,
    returning: buyers - fresh,
    perBuyer: buyers > 0 ? Math.round((revenue / buyers) * 100) / 100 : 0
  }
}

/** The buyer totals row (current and previous window) → KPIs. */
export function buildBuyerKpis (row: Record<string, unknown>): Omit<BuyerAnalytics, 'points'> {
  const current = buyerWindow(row, 'cur')
  const previous = buyerWindow(row, 'prev')
  return {
    buyers: kpi(current.buyers, previous.buyers),
    newBuyers: kpi(current.fresh, previous.fresh),
    returningBuyers: kpi(current.returning, previous.returning),
    revenuePerBuyer: kpi(current.perBuyer, previous.perBuyer)
  }
}

const LOW_STOCK = 10

/** Null stock means the product doesn't track it. */
export function stockState (stock: number | null): StockState {
  if (stock == null) return 'untracked'
  if (stock <= 0) return 'out'
  return stock <= LOW_STOCK ? 'low' : 'in'
}
