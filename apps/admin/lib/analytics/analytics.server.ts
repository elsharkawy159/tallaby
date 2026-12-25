// Deliberately NOT "use server": read only by Server Components on /analytics.

import { db } from '@workspace/db'
import { sql } from 'drizzle-orm'
import { getAdminUser } from '@/actions/auth'
import { runLimited, toNumber } from './analytics.lib'
import { buildBuyerKpis, fillBuyerPoints } from './buyers.lib'
import { kpi, sharePercent } from './overview.lib'
import { bucketOf, cur, either, EXCLUDED, periodBounds, prv, rows } from './overview.server'
import type { BuyerAnalytics, CategorySales, TopProduct, TopStore } from './analytics.types'
import type { OverviewKpi, OverviewPeriod } from './overview.types'

/**
 * Loaders of /analytics, one per tab, so only the open tab's queries run. GMV,
 * orders and the average order come from the overview's getOverviewTrend, and
 * everything else counts the same orders: not a test, EGP, not cancelled,
 * refunded or returned.
 */
const COUNTED = sql`NOT o.is_test AND coalesce(o.currency, 'EGP') = 'EGP' AND o.status NOT IN ${EXCLUDED}`

/** Registered shoppers who joined: guests and sellers are left out (same rule as the sidebar badge). */
export async function getNewCustomers (period: OverviewPeriod): Promise<OverviewKpi> {
  await getAdminUser()
  const [result] = await runLimited([
    () => db.execute(sql`
      WITH ${periodBounds(period)}
      SELECT
        count(*) FILTER (WHERE ${cur('us.created_at')})::int AS cur,
        count(*) FILTER (WHERE ${prv('us.created_at')})::int AS prev
      FROM users us, b
      WHERE us.role = 'customer' AND us.is_guest = false
        AND NOT EXISTS (SELECT 1 FROM sellers se WHERE se.id = us.id)
        AND ${either('us.created_at')}
    `)
  ])
  const row = rows(result)[0] ?? {}
  return kpi(toNumber(row.cur), toNumber(row.prev))
}

/** Buyers of the period, new against returning, in total and per bucket. */
export async function getBuyerAnalytics (period: OverviewPeriod): Promise<BuyerAnalytics> {
  await getAdminUser()
  const bounds = periodBounds(period)
  // The first counted order ever, only for buyers seen in either window.
  const buyerOrders = sql`
    bo AS (
      SELECT o.user_id, o.created_at, o.total_amount
      FROM orders o, b WHERE ${COUNTED} AND o.user_id IS NOT NULL AND ${either('o.created_at')}
    ),
    fo AS (
      SELECT o.user_id, min(o.created_at) AS at FROM orders o
      WHERE ${COUNTED} AND o.user_id IN (SELECT bo.user_id FROM bo) GROUP BY o.user_id
    )`
  const [totals, series] = await runLimited([
    () => db.execute(sql`
      WITH ${bounds}, ${buyerOrders}
      SELECT
        count(DISTINCT bo.user_id) FILTER (WHERE ${cur('bo.created_at')})::int AS buyers_cur,
        count(DISTINCT bo.user_id) FILTER (WHERE ${prv('bo.created_at')})::int AS buyers_prev,
        count(DISTINCT bo.user_id) FILTER (WHERE ${cur('bo.created_at')} AND ${cur('fo.at')})::int AS new_buyers_cur,
        count(DISTINCT bo.user_id) FILTER (WHERE ${prv('bo.created_at')} AND ${prv('fo.at')})::int AS new_buyers_prev,
        coalesce(sum(bo.total_amount) FILTER (WHERE ${cur('bo.created_at')}), 0)::numeric(14,2)::text AS revenue_cur,
        coalesce(sum(bo.total_amount) FILTER (WHERE ${prv('bo.created_at')}), 0)::numeric(14,2)::text AS revenue_prev
      FROM bo JOIN fo ON fo.user_id = bo.user_id CROSS JOIN b
    `),
    () => db.execute(sql`
      WITH ${bounds}, ${buyerOrders}
      SELECT x.i,
        count(DISTINCT x.user_id) FILTER (WHERE x.first_i = x.i)::int AS new_buyers,
        count(DISTINCT x.user_id) FILTER (WHERE x.first_i <> x.i)::int AS returning_buyers
      FROM (
        SELECT bo.user_id, ${bucketOf('bo.created_at', period)} AS i,
          CASE WHEN fo.at >= b.s THEN ${bucketOf('fo.at', period)} ELSE -1 END AS first_i
        FROM bo JOIN fo ON fo.user_id = bo.user_id CROSS JOIN b
        WHERE ${cur('bo.created_at')}
      ) x GROUP BY x.i
    `)
  ])
  return {
    ...buildBuyerKpis(rows(totals)[0] ?? {}),
    points: fillBuyerPoints(period, rows(series))
  }
}

/** The ten products that sold the most in the period, with the stock they have now. */
export async function getTopProducts (period: OverviewPeriod): Promise<TopProduct[]> {
  await getAdminUser()
  const [result] = await runLimited([
    () => db.execute(sql`
      WITH ${periodBounds(period)},
      sold AS (
        SELECT oi.product_id, max(oi.product_name) AS name,
          sum(oi.total) AS revenue, count(DISTINCT oi.order_id)::int AS orders, sum(oi.quantity)::int AS units
        FROM order_items oi JOIN orders o ON o.id = oi.order_id CROSS JOIN b
        WHERE ${COUNTED} AND ${cur('o.created_at')} AND oi.product_id IS NOT NULL
        GROUP BY oi.product_id ORDER BY revenue DESC NULLS LAST LIMIT 10
      )
      SELECT p.id, st.id AS store_id, st.name AS store_name,
        coalesce(nullif(sold.name, ''), (SELECT t.title FROM product_translations t
          WHERE t.product_id = p.id AND nullif(t.title, '') IS NOT NULL
          ORDER BY (t.locale = 'ar') DESC LIMIT 1), 'Untitled product') AS name,
        sold.revenue::numeric(14,2)::text AS revenue, sold.orders, sold.units,
        CASE WHEN p.track_stock THEN coalesce(
          (SELECT sum(coalesce(v.stock, 0)) FROM product_variants v WHERE v.product_id = p.id),
          p.quantity, 0)::int END AS stock
      FROM sold JOIN products p ON p.id = sold.product_id
      LEFT JOIN stores st ON st.id = p.store_id
      ORDER BY sold.revenue DESC NULLS LAST
    `)
  ])
  return rows(result).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    storeId: row.store_id ? String(row.store_id) : null,
    storeName: row.store_name ? String(row.store_name) : null,
    revenue: toNumber(row.revenue),
    orders: toNumber(row.orders),
    units: toNumber(row.units),
    stock: row.stock == null ? null : toNumber(row.stock)
  }))
}

/** The twenty stores with the most GMV in the period, against the one before. */
export async function getTopStores (period: OverviewPeriod): Promise<TopStore[]> {
  await getAdminUser()
  const [result] = await runLimited([
    () => db.execute(sql`
      WITH ${periodBounds(period)},
      x AS (
        SELECT o.store_id,
          coalesce(sum(o.total_amount) FILTER (WHERE ${COUNTED} AND ${cur('o.created_at')}), 0) AS gmv,
          coalesce(sum(o.total_amount) FILTER (WHERE ${COUNTED} AND ${prv('o.created_at')}), 0) AS prev_gmv,
          count(*) FILTER (WHERE ${COUNTED} AND ${cur('o.created_at')})::int AS orders,
          count(*) FILTER (WHERE o.status = 'delivered' AND ${cur('o.created_at')})::int AS delivered,
          count(*) FILTER (WHERE o.status = 'returned' AND ${cur('o.created_at')})::int AS returned
        FROM orders o, b
        WHERE NOT o.is_test AND o.store_id IS NOT NULL AND ${either('o.created_at')}
        GROUP BY o.store_id
      )
      SELECT st.id, st.name, coalesce(nullif(se.display_name, ''), nullif(se.business_name, '')) AS seller_name,
        x.gmv::numeric(14,2)::text AS gmv, x.prev_gmv::numeric(14,2)::text AS prev_gmv,
        x.orders, x.delivered, x.returned
      FROM x JOIN stores st ON st.id = x.store_id AND st.deleted_at IS NULL
      LEFT JOIN sellers se ON se.id = st.seller_id
      WHERE x.orders > 0
      ORDER BY x.gmv DESC, x.orders DESC
      LIMIT 20
    `)
  ])
  return rows(result).map((row) => {
    const gmv = toNumber(row.gmv)
    const orders = toNumber(row.orders)
    const delivered = toNumber(row.delivered)
    const finished = delivered + toNumber(row.returned)
    return {
      id: String(row.id),
      name: String(row.name),
      sellerName: row.seller_name ? String(row.seller_name) : null,
      gmv: kpi(gmv, toNumber(row.prev_gmv)),
      orders,
      averageOrder: orders > 0 ? gmv / orders : 0,
      deliveryRate: finished > 0 ? sharePercent(delivered, finished) : null
    }
  })
}

/** Item sales by Tallaby category, against the period before. */
export async function getCategorySales (period: OverviewPeriod): Promise<CategorySales[]> {
  await getAdminUser()
  const [result] = await runLimited([
    () => db.execute(sql`
      WITH ${periodBounds(period)},
      x AS (
        SELECT p.category_id,
          coalesce(sum(oi.total) FILTER (WHERE ${cur('o.created_at')}), 0) AS revenue,
          coalesce(sum(oi.total) FILTER (WHERE ${prv('o.created_at')}), 0) AS prev_revenue
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        LEFT JOIN products p ON p.id = oi.product_id CROSS JOIN b
        WHERE ${COUNTED} AND ${either('o.created_at')}
        GROUP BY p.category_id
      )
      SELECT x.category_id AS id, coalesce(nullif(c.name, ''), c.name_ar, 'No category') AS name,
        x.revenue::numeric(14,2)::text AS revenue, x.prev_revenue::numeric(14,2)::text AS prev_revenue,
        (sum(x.revenue) OVER ())::numeric(14,2)::text AS total,
        (SELECT count(*)::int FROM products ap
          WHERE ap.category_id = x.category_id AND ap.status = 'active' AND ap.deleted_at IS NULL) AS products
      FROM x LEFT JOIN categories c ON c.id = x.category_id
      WHERE x.revenue > 0
      ORDER BY x.revenue DESC
      LIMIT 12
    `)
  ])
  return rows(result).map((row) => ({
    id: row.id ? String(row.id) : null,
    name: String(row.name),
    revenue: kpi(toNumber(row.revenue), toNumber(row.prev_revenue)),
    products: toNumber(row.products),
    share: sharePercent(toNumber(row.revenue), toNumber(row.total))
  }))
}
