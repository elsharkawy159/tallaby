import Link from 'next/link'
import type { ReactNode } from 'react'
import { Banknote, Receipt, Repeat, ShoppingCart, UserPlus, Users } from 'lucide-react'
import { Skeleton } from '@workspace/ui/components/skeleton'
import { cn } from '@workspace/ui/lib/utils'
import {
  getBuyerAnalytics,
  getCategorySales,
  getNewCustomers,
  getTopProducts,
  getTopStores
} from '@/lib/analytics/analytics.server'
import type { StockState } from '@/lib/analytics/analytics.types'
import { stockState } from '@/lib/analytics/buyers.lib'
import { sparkSeries } from '@/lib/analytics/overview.lib'
import { getOverviewTrend } from '@/lib/analytics/overview.server'
import type { OverviewPeriod } from '@/lib/analytics/overview.types'
import { AdminTable } from '../_components/admin-table/admin-table'
import { productHref, storeHref } from '../_components/entity/entity-href.lib'
import {
  Delta,
  Empty,
  KpiTile,
  money,
  Note,
  num,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  type PillTone
} from '../dashboard.ui'
import { PeriodBars } from './period-bars.client'

/** Sections of /analytics: async Server Components, each streamed by page.tsx behind its own Suspense. */

interface TabProps {
  period: OverviewPeriod
}

const grid = 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'
const cellLink = 'font-semibold hover:text-primary-ink'
/** One line, cut with an ellipsis, left-aligned in both directions. */
const cutName = 'block min-w-0 truncate text-left'
const count = (value: number, one: string) => `${num(value)} ${value === 1 ? one : `${one}s`}`

export async function AnalyticsKpis ({ period }: TabProps) {
  const [trend, customers] = await Promise.all([getOverviewTrend(period), getNewCustomers(period)])
  return (
    <div className={grid}>
      <KpiTile title="GMV (EGP orders)" icon={Banknote} value={num(trend.gmv.current)} unit="EGP" metric={trend.gmv} spark={sparkSeries(trend.points, 'gmv')} href="/orders" />
      <KpiTile title="Orders" icon={ShoppingCart} value={num(trend.orders.current)} metric={trend.orders} spark={sparkSeries(trend.points, 'orders')} href="/orders" />
      <KpiTile title="Average order" icon={Receipt} value={num(trend.averageOrder.current)} unit="EGP" metric={trend.averageOrder} href="/orders" />
      <KpiTile title="New customers" icon={UserPlus} value={num(customers.current)} metric={customers} hint="Registered; no guests or sellers" href="/customers" />
    </div>
  )
}

export function AnalyticsKpisSkeleton () {
  return (
    <div className={grid}>
      {Array.from({ length: 4 }, (_, i) => (
        <Panel key={i} className="gap-2 px-4 py-3.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-3.5 w-full" />
        </Panel>
      ))}
    </div>
  )
}

/* ── Sales ─────────────────────────────────────────────────────────────── */

export async function SalesTab ({ period }: TabProps) {
  const { points } = await getOverviewTrend(period)
  const labels = points.map((point) => point.label)
  const per = `Per ${period.bucket}, Cairo time`
  const empty = 'No orders in this period.'
  return (
    <div className="flex flex-col gap-5">
      <Panel>
        <PanelHeader title="GMV" description={`${per}. Cancelled, refunded and returned orders are left out.`} />
        <PanelBody>
          <PeriodBars labels={labels} unit="egp" empty={empty} series={[{ name: 'GMV', values: points.map((p) => p.gmv), tone: 'primary' }]} />
        </PanelBody>
      </Panel>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Orders" description={per} />
          <PanelBody>
            <PeriodBars labels={labels} unit="count" empty={empty} series={[{ name: 'Orders', values: points.map((p) => p.orders), tone: 'primary' }]} />
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Average order" description={per} />
          <PanelBody>
            <PeriodBars
              labels={labels}
              unit="egp"
              empty={empty}
              series={[{ name: 'Average order', values: points.map((p) => (p.gmvOrders > 0 ? p.gmv / p.gmvOrders : 0)), tone: 'primary' }]}
            />
          </PanelBody>
        </Panel>
      </div>
    </div>
  )
}

/* ── Customers ─────────────────────────────────────────────────────────── */

export async function CustomersTab ({ period }: TabProps) {
  const data = await getBuyerAnalytics(period)
  return (
    <div className="flex flex-col gap-5">
      <div className={grid}>
        <KpiTile title="Buyers" icon={Users} value={num(data.buyers.current)} metric={data.buyers} hint="Placed at least one order" href="/customers" />
        <KpiTile title="New buyers" icon={UserPlus} value={num(data.newBuyers.current)} metric={data.newBuyers} hint="First order ever" href="/customers" />
        <KpiTile title="Returning buyers" icon={Repeat} value={num(data.returningBuyers.current)} metric={data.returningBuyers} hint="Ordered before this period" href="/customers" />
        <KpiTile title="GMV per buyer" icon={Banknote} value={num(data.revenuePerBuyer.current)} unit="EGP" metric={data.revenuePerBuyer} href="/orders" />
      </div>
      <Panel>
        <PanelHeader title="New and returning buyers" description={`Per ${period.bucket}, Cairo time`} />
        <PanelBody>
          <PeriodBars
            labels={data.points.map((point) => point.label)}
            unit="count"
            empty="No buyers in this period."
            series={[
              { name: 'New', values: data.points.map((p) => p.new), tone: 'primary' },
              { name: 'Returning', values: data.points.map((p) => p.returning), tone: 'accent' }
            ]}
          />
          <Note className="mt-4">Buyers include guests. Someone who orders again as a new guest counts as a new buyer.</Note>
        </PanelBody>
      </Panel>
    </div>
  )
}

/* ── Ranked rows ───────────────────────────────────────────────────────── */

interface RankedRow {
  key: string
  name: string
  href?: string
  sub: ReactNode
  /** EGP. */
  value: number
  extra: ReactNode
}

/** Horizontal bars, longest first: names get the full width, so long Arabic ones stay readable. */
function RankedBars ({ rows }: { rows: RankedRow[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value))
  return (
    <ol className="flex flex-col gap-3.5">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            {/* dir=auto cuts a long Arabic name at its end, not its start. */}
            {row.href
              ? <Link href={row.href} dir="auto" title={row.name} className={cn(cellLink, cutName)}>{row.name}</Link>
              : <b dir="auto" className={cn('font-semibold', cutName)}>{row.name}</b>}
            <b className="shrink-0 font-semibold tabular-nums">{money(row.value)}</b>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <i className="block h-full rounded-full bg-primary" style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
          <div className="flex justify-between gap-3 text-xs text-muted-foreground tabular-nums">
            <span className="min-w-0 truncate">{row.sub}</span>
            <span className="shrink-0">{row.extra}</span>
          </div>
        </li>
      ))}
    </ol>
  )
}

/* ── Products ──────────────────────────────────────────────────────────── */

const STOCK: Record<StockState, { label: string, tone: PillTone }> = {
  untracked: { label: 'Not tracked', tone: 'neutral' },
  out: { label: 'Out of stock', tone: 'danger' },
  low: { label: 'Low', tone: 'accent' },
  in: { label: 'In stock', tone: 'success' }
}

export async function ProductsTab ({ period }: TabProps) {
  const products = await getTopProducts(period)
  if (products.length === 0) {
    return (
      <Panel>
        <PanelHeader title="Top products" description="By item sales in this period" />
        <PanelBody><Empty>No products sold in this period.</Empty></PanelBody>
      </Panel>
    )
  }
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <Panel>
        <PanelHeader title="Top products" description="By item sales in this period, before shipping" />
        <PanelBody>
          <RankedBars
            rows={products.map((product) => ({
              key: product.id,
              name: product.name,
              href: productHref(product.id),
              sub: product.storeId && product.storeName
                ? <Link href={storeHref(product.storeId)} className="hover:text-foreground hover:underline"><bdi>{product.storeName}</bdi></Link>
                : 'No store',
              value: product.revenue,
              extra: `${count(product.orders, 'order')} · ${count(product.units, 'unit')}`
            }))}
          />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Stock of these products" description="Right now, all variants added up" />
        <PanelBody>
          <AdminTable
            columns={[
              { id: 'product', header: 'Product', sortable: true, className: 'max-w-[220px]' },
              { id: 'units', header: 'Sold', sortable: true, descFirst: true, align: 'end' },
              { id: 'stock', header: 'Left', sortable: true, align: 'end' },
              { id: 'status', header: 'Status' }
            ]}
            rows={products.map((product) => {
              const status = STOCK[stockState(product.stock)]
              return {
                id: product.id,
                cells: {
                  product: <Link href={productHref(product.id)} dir="auto" className={cn(cellLink, cutName)} title={product.name}>{product.name}</Link>,
                  units: num(product.units),
                  stock: product.stock == null ? '—' : num(product.stock),
                  status: <Pill tone={status.tone}>{status.label}</Pill>
                },
                sortValues: { product: product.name, units: product.units, stock: product.stock }
              }
            })}
          />
        </PanelBody>
      </Panel>
    </div>
  )
}

/* ── Stores ────────────────────────────────────────────────────────────── */

export async function StoresTab ({ period }: TabProps) {
  const stores = await getTopStores(period)
  return (
    <Panel>
      <PanelHeader title="Top stores" description="By GMV in this period, up to 20. Growth is against the period before." />
      <PanelBody>
        <AdminTable
          emptyMessage="No store orders in this period."
          defaultSort={{ id: 'gmv', desc: true }}
          columns={[
            { id: 'store', header: 'Store', sortable: true },
            { id: 'gmv', header: 'GMV', sortable: true, descFirst: true, align: 'end' },
            { id: 'growth', header: 'Growth', align: 'end' },
            { id: 'orders', header: 'Orders', sortable: true, descFirst: true, align: 'end' },
            { id: 'average', header: 'Average order', sortable: true, descFirst: true, align: 'end' },
            { id: 'delivery', header: 'Delivery rate', sortable: true, descFirst: true, align: 'end' }
          ]}
          rows={stores.map((store) => ({
            id: store.id,
            cells: {
              store: (
                <Link href={storeHref(store.id)} className="group block max-w-[240px]">
                  <b dir="auto" className={cn('font-semibold group-hover:text-primary-ink', cutName)}>{store.name}</b>
                  {store.sellerName && store.sellerName !== store.name && (
                    <small dir="auto" className={cn('text-xs text-muted-foreground', cutName)}>{store.sellerName}</small>
                  )}
                </Link>
              ),
              gmv: <b className="font-semibold tabular-nums">{money(store.gmv.current)}</b>,
              growth: <Delta metric={store.gmv} />,
              orders: num(store.orders),
              average: money(store.averageOrder),
              delivery: store.deliveryRate == null ? '—' : `${store.deliveryRate}%`
            },
            sortValues: {
              store: store.name,
              gmv: store.gmv.current,
              orders: store.orders,
              average: store.averageOrder,
              delivery: store.deliveryRate
            }
          }))}
        />
      </PanelBody>
    </Panel>
  )
}

/* ── Categories ────────────────────────────────────────────────────────── */

export async function CategoriesTab ({ period }: TabProps) {
  const categories = await getCategorySales(period)
  return (
    <Panel>
      <PanelHeader title="Top categories" description="By item sales in this period, up to 12. Growth is against the period before." />
      <PanelBody>
        {categories.length === 0
          ? <Empty>No products sold in this period.</Empty>
          : (
            <RankedBars
              rows={categories.map((category) => ({
                key: category.id ?? 'none',
                name: category.name,
                sub: `${category.share}% of item sales${category.id ? ` · ${count(category.products, 'active product')}` : ''}`,
                value: category.revenue.current,
                extra: <Delta metric={category.revenue} />
              }))}
            />
            )}
        <Note className="mt-4">Item sales don’t include shipping, so they don’t add up to GMV.</Note>
      </PanelBody>
    </Panel>
  )
}
