import Link from 'next/link'
import {
  Activity,
  Banknote,
  ChevronRight,
  CircleDollarSign,
  Globe,
  HandCoins,
  Handshake,
  IdCard,
  Landmark,
  LayoutTemplate,
  Megaphone,
  MessageSquarePlus,
  Package,
  PackageCheck,
  PlugZap,
  Receipt,
  Scale,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Store,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon
} from 'lucide-react'
import { FREE_ORDER_FEE_PIASTRES } from '@workspace/lib/billing'
import { todoTotal } from '@workspace/lib/admin'
import { storeHostname } from '@workspace/lib/storefront'
import { cn } from '@workspace/ui/lib/utils'
import {
  AdminTable,
  ago,
  EmptyState,
  money,
  Note,
  number,
  Panel,
  PanelBody,
  PanelHeader,
  percent,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge
} from '@/components/admin-ui'
import { COUNTED_ORDER_NOTE } from '@/lib/analytics/counted-order.lib'
import { getTopUpProviders } from '@/lib/analytics/overview-money.server'
import { cardConversion, sparkSeries } from '@/lib/analytics/overview.lib'
import { getOverviewSnapshot, getOverviewStores, getOverviewTrend } from '@/lib/analytics/overview.server'
import type { OverviewPeriod } from '@/lib/analytics/overview.types'
import { EntityAvatar } from './_components/entity/entity-avatar'
import { GmvFeesChart } from './dashboard-chart.client'
import { TODO_TABS, type TodoTabKey } from './todo/todo.lib'
import { getTodoCounts } from './todo/todo.server'
import { topUpProviderLabel } from './wallets/store-wallets.lib'

/**
 * The admin home. Each export is an async Server Component owning one query;
 * page.tsx wraps each in its own Suspense boundary so a slow aggregate delays
 * only its cards.
 */

/** Totals and averages read better without piastres. */
const whole = (value: number, currency?: string) => money(Math.round(value), currency)
const panelLink = 'text-[13px] font-semibold whitespace-nowrap text-primary-ink hover:underline'
const groupTitle = 'text-[13px] font-semibold text-muted-foreground'
/** The stat cards' lines of facts. */
const facts = 'flex flex-col gap-1'

/* ── Right now ─────────────────────────────────────────────────────────── */

export async function SnapshotSection () {
  const { stores, sellers, pendingTopUps, wallets } = await getOverviewSnapshot()
  const [main, ...others] = wallets
  return (
    <section aria-labelledby="snapshot-title" className="flex flex-col gap-2.5">
      <h2 id="snapshot-title" className={groupTitle}>Right now</h2>
      <StatGrid className="grid-cols-1 sm:grid-cols-2">
        <StatCard
          label="Stores"
          icon={Store}
          href="/stores"
          value={stores.total}
          hint={
            <div className={facts}>
              <span><Link href="/stores?site=published"><b>{number(stores.published)}</b> published</Link> ({percent(stores.published, stores.total)})</span>
              <span>
                <Link href="/stores?site=draft"><b>{number(stores.neverPublished)}</b> never published</Link>,{' '}
                <Link href="/stores?site=unpublished"><b>{number(stores.offline)}</b> switched off</Link>,{' '}
                <Link href="/stores?status=suspended">
                  <b className={cn(stores.suspended > 0 && 'text-destructive-foreground!')}>{number(stores.suspended)}</b> suspended
                </Link>
              </span>
            </div>
          }
        />
        <StatCard
          label="Sellers"
          icon={Users}
          href="/sellers"
          value={sellers.total}
          hint={
            <div className={facts}>
              <span><b>{number(sellers.activated)}</b> activated ({percent(sellers.activated, sellers.total)})</span>
              <span><b className="text-success!">{number(sellers.paidTopUp)}</b> paid a top-up, <b>{number(sellers.creditOnly)}</b> by admin credit only</span>
            </div>
          }
        />
        <StatCard
          label="Held in store wallets"
          icon={Wallet}
          href="/wallets?balance=positive"
          value={main ? whole(main.positiveTotal, main.currency) : money(0)}
          hint={
            <div className={facts}>
              {main
                ? (
                  <>
                    <span>
                      <Link href="/wallets?balance=positive"><b>{number(main.positiveCount)}</b> wallets above zero</Link>, net{' '}
                      <b>{whole(main.positiveTotal + main.negativeTotal, main.currency)}</b>
                    </span>
                    <span>
                      <Link href="/wallets?balance=negative" className={cn(main.negativeCount > 0 && 'text-destructive-foreground')}>
                        <b className={cn(main.negativeCount > 0 && 'text-destructive-foreground!')}>{number(main.negativeCount)}</b> below zero
                        {main.negativeCount > 0 && <> ({whole(main.negativeTotal, main.currency)})</>}
                      </Link>
                    </span>
                    {others.map((w) => (
                      <span key={w.currency}>
                        {w.currency}: <b>{money(w.positiveTotal, w.currency)}</b> held in {number(w.wallets)} wallets
                      </span>
                    ))}
                  </>
                  )
                : <span>No store wallets yet.</span>}
            </div>
          }
        />
        <StatCard
          label="Top-ups awaiting review"
          icon={Receipt}
          href="/store-top-ups"
          value={pendingTopUps.count}
          hint={
            <div className={facts}>
              <span><b>{money(pendingTopUps.amount)}</b> paid by sellers, waiting for a proof check</span>
              <span><Link href="/store-top-ups">Review InstaPay and wallet proofs</Link></span>
            </div>
          }
        />
      </StatGrid>
    </section>
  )
}

/* ── Period numbers ────────────────────────────────────────────────────── */

export async function KpiSection ({ period }: { period: OverviewPeriod }) {
  const trend = await getOverviewTrend(period)
  const p = trend.points
  return (
    <section aria-labelledby="period-title" className="flex flex-col gap-2.5">
      <h2 id="period-title" className={groupTitle}>{period.label}, {period.rangeLabel}</h2>
      <StatGrid className="md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        <StatCard label="GMV (EGP orders)" icon={Banknote} value={trend.gmv.current} unit="EGP" delta={trend.gmv} spark={sparkSeries(p, 'gmv')} hint="Online orders count once paid" href="/orders" />
        <StatCard label="Orders" icon={ShoppingCart} value={trend.orders.current} delta={trend.orders} spark={sparkSeries(p, 'orders')} href="/orders" />
        <StatCard
          label="Platform fees"
          icon={Landmark}
          value={trend.fees.current}
          unit="EGP"
          delta={trend.fees}
          spark={sparkSeries(p, 'fees')}
          hint={`${money(FREE_ORDER_FEE_PIASTRES / 100)} per order on Free`}
          href="/wallets?tab=ledger&type=fee"
        />
        <StatCard label="Average order" icon={Receipt} value={trend.averageOrder.current} unit="EGP" delta={trend.averageOrder} href="/orders" />
        <StatCard label="Active stores" icon={Activity} value={trend.activeStores.current} delta={trend.activeStores} hint="At least one counted order" href="/stores" />
        <StatCard label="Delivered orders" icon={PackageCheck} value={trend.deliveredOrders.current} delta={trend.deliveredOrders} href="/orders" />
        <StatCard label="New sellers" icon={UserPlus} value={trend.newSellers.current} delta={trend.newSellers} spark={sparkSeries(p, 'newSellers')} href="/sellers" />
        <StatCard label="New stores" icon={Sparkles} value={trend.newStores.current} delta={trend.newStores} spark={sparkSeries(p, 'newStores')} href="/stores" />
        <StatCard
          label="Published first time"
          icon={Globe}
          value={trend.firstPublished.current}
          delta={trend.firstPublished}
          spark={sparkSeries(p, 'firstPublished')}
          href="/stores?site=published"
        />
        <StatCard
          label="Top-ups"
          icon={CircleDollarSign}
          value={trend.topUps.current}
          delta={trend.topUps}
          spark={sparkSeries(p, 'topUps')}
          hint={`${whole(trend.topUpPaid.current)} from ${number(trend.topUpSellers)} sellers, ${number(trend.firstTopUps)} for the first time. ${whole(trend.topUpCredited)} in wallets`}
          href="/wallets?tab=topups&status=succeeded"
        />
        <StatCard
          label="Admin credits"
          icon={HandCoins}
          value={trend.adminCredits.current}
          delta={trend.adminCredits}
          hint={`${number(trend.adminCreditSellers)} sellers, net ${whole(trend.adminCreditNet)}`}
          href="/wallets?tab=ledger&type=adjustment"
        />
        <StatCard
          label="Newly activated"
          icon={UserCheck}
          value={trend.newlyActivated.current}
          delta={trend.newlyActivated}
          hint="First top-up or credit"
          href="/sellers"
        />
      </StatGrid>
    </section>
  )
}

/* ── Sales chart ───────────────────────────────────────────────────────── */

export async function TrendSection ({ period }: { period: OverviewPeriod }) {
  const trend = await getOverviewTrend(period)
  const summary: Array<[string, string]> = [
    ['Platform fees', whole(trend.fees.current)],
    ['Delivered orders', number(trend.deliveredOrders.current)],
    ['Average order', whole(trend.averageOrder.current)],
    ['Top-ups paid', whole(trend.topUpPaid.current)]
  ]
  return (
    <Panel>
      <PanelHeader
        title="GMV (EGP orders) and platform fees"
        description={`Per ${period.bucket}, Cairo time. ${COUNTED_ORDER_NOTE}`}
        action={
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-primary align-[-1px]" />GMV</span>
            <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-accent align-[-1px]" />Platform fees</span>
          </div>
        }
      />
      <PanelBody>
        <GmvFeesChart points={trend.points} />
        <div className="mt-1 grid grid-cols-2 gap-3 md:grid-cols-4">
          {summary.map(([label, value]) => (
            <div key={label} className="rounded-[10px] bg-muted px-3 py-2.5">
              <span className="block text-[11.5px] text-muted-foreground">{label}</span>
              <b className="text-[15px] tabular-nums">{value}</b>
            </div>
          ))}
        </div>
      </PanelBody>
    </Panel>
  )
}

/* ── Needs attention ───────────────────────────────────────────────────── */

type Tone = 'primary' | 'accent' | 'danger'

const ICON_TONE: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary-ink',
  accent: 'bg-accent-soft text-accent-ink',
  danger: 'bg-destructive-soft text-destructive-foreground'
}

const ATTENTION: Record<Exclude<TodoTabKey, 'all'>, { icon: LucideIcon, tone: Tone }> = {
  'top-ups': { icon: Wallet, tone: 'accent' },
  'tallaby-pay': { icon: Landmark, tone: 'accent' },
  referrals: { icon: HandCoins, tone: 'accent' },
  identity: { icon: IdCard, tone: 'accent' },
  'sales-team': { icon: Scale, tone: 'accent' },
  'account-deletions': { icon: UserMinus, tone: 'danger' },
  domains: { icon: ShieldAlert, tone: 'danger' },
  integrations: { icon: PlugZap, tone: 'danger' },
  fulfillment: { icon: Package, tone: 'primary' },
  ads: { icon: Megaphone, tone: 'primary' },
  freelancers: { icon: Handshake, tone: 'primary' },
  themes: { icon: LayoutTemplate, tone: 'primary' },
  apps: { icon: MessageSquarePlus, tone: 'primary' },
  products: { icon: Package, tone: 'primary' },
  sellers: { icon: UserCheck, tone: 'accent' }
}

/** What is waiting, by type: the same counts as the menu badges and To do. */
export async function AttentionSection () {
  const counts = await getTodoCounts()
  const total = todoTotal(counts)
  const items = TODO_TABS.map((tab) => ({
    ...tab,
    ...ATTENTION[tab.key],
    value: todoTotal(counts, tab.types),
    failed: tab.types.some((type) => counts[type] === null)
  })).filter((item) => item.value > 0 || item.failed)
  return (
    <Panel>
      <PanelHeader
        title="Needs attention"
        description="Work waiting on us"
        action={<Link href="/todo" className={panelLink}>{total > 0 ? `All ${number(total)}` : 'To do'}</Link>}
      />
      <PanelBody className="pt-2">
        {items.length === 0 && <EmptyState title="Nothing is waiting." />}
        {items.map((item) => (
          <Link
            key={item.key}
            href={`/todo?type=${item.key}`}
            className="group flex items-center gap-3 border-t py-[11px] first:border-t-0"
          >
            <span className={cn('grid size-[34px] shrink-0 place-items-center rounded-[10px]', ICON_TONE[item.tone])}>
              <item.icon className="size-4" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold group-hover:text-primary-ink">{item.label}</span>
            <span className="text-[15px] font-bold tabular-nums">{item.failed && item.value === 0 ? 'Not loaded' : number(item.value)}</span>
            <ChevronRight className="size-[15px] shrink-0 text-faint" />
          </Link>
        ))}
      </PanelBody>
    </Panel>
  )
}

/* ── Top-ups ───────────────────────────────────────────────────────────── */

/** The methods in one short list; the rows and credits are in Wallets. */
export async function TopUpsSection ({ period }: { period: OverviewPeriod }) {
  const providers = await getTopUpProviders(period)
  const card = cardConversion(providers)
  return (
    <Panel>
      <PanelHeader
        title="Wallet top-ups"
        description="Started this period, by method. Tallaby's test account is left out."
        action={<Link href="/wallets?tab=topups" className={panelLink}>All top-ups</Link>}
      />
      <PanelBody className="pt-2">
        {providers.length === 0 && <EmptyState title="No top-ups started in this period." />}
        <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
          {providers.map((row) => (
            <div key={row.provider} className="flex items-baseline justify-between gap-3 border-t py-2.5 text-[13px] first:border-t-0 sm:border-t-0">
              <span className="min-w-0">
                <span className="block font-semibold">{topUpProviderLabel(row.provider)}</span>
                <small className="block text-xs text-muted-foreground tabular-nums">
                  {[
                    `${number(row.succeeded)} credited`,
                    row.pending > 0 && `${number(row.pending)} pending`,
                    row.failed > 0 && `${number(row.failed)} failed`
                  ].filter(Boolean).join(', ')}
                </small>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <b className="font-semibold">{money(row.paid)}</b>
                {row.credited !== row.paid && <small className="block text-xs text-muted-foreground">{money(row.credited)} in wallets</small>}
              </span>
            </div>
          ))}
        </div>
        <Note className="mt-2 flex flex-wrap justify-between gap-2">
          <span>
            Card conversion <b>{card ? percent(card.percent) : '—'}</b>
            {card && <> ({number(card.succeeded)} of {number(card.started)} started)</>}
          </span>
          <Link href="/wallets?tab=credits" className="font-semibold text-primary-ink hover:underline">Recent top-ups and credits</Link>
        </Note>
      </PanelBody>
    </Panel>
  )
}

/* ── Stores ────────────────────────────────────────────────────────────── */

export async function TopStoresSection ({ period }: { period: OverviewPeriod }) {
  const { top } = await getOverviewStores(period)
  return (
    <Panel>
      <PanelHeader
        title="Top stores"
        description="By GMV in this period. Growth is against the period before."
        action={<Link href="/stores" className={panelLink}>View all stores</Link>}
      />
      <PanelBody className="px-2 sm:px-2">
        <AdminTable
          emptyMessage="No store orders in this period."
          columns={[
            { id: 'store', header: 'Store' },
            { id: 'site', header: 'Website' },
            { id: 'orders', header: 'Orders', align: 'end' },
            { id: 'gmv', header: 'GMV', align: 'end' },
            { id: 'growth', header: 'Growth', align: 'end' },
            { id: 'delivery', header: 'Delivered', align: 'end' },
            { id: 'wallet', header: 'Wallet', align: 'end' }
          ]}
          rows={top.map((store) => ({
            id: store.id,
            cells: {
              store: (
                <Link href={`/stores/${store.id}`} className="group flex max-w-[240px] items-center xl:max-w-[132px] gap-2.5">
                  <EntityAvatar kind="store" name={store.name} src={store.logoUrl} seed={store.id} />
                  <span className="min-w-0">
                    <b className="block truncate font-semibold group-hover:text-primary-ink" title={store.name}>{store.name}</b>
                    <small className="block truncate text-xs text-muted-foreground">{storeHostname(store.subdomain, store.customDomain)}</small>
                  </span>
                </Link>
              ),
              site: <StatusBadge kind="site" status={store.siteStatus} />,
              orders: number(store.orders),
              gmv: <b className="font-semibold">{whole(store.gmv)}</b>,
              growth: store.growthPercent == null
                ? <span className="text-muted-foreground">New</span>
                : (
                  <span className={cn('font-semibold', store.growthPercent >= 0 ? 'text-success' : 'text-destructive-foreground')}>
                    {store.growthPercent > 0 && '+'}{percent(store.growthPercent)}
                  </span>
                  ),
              delivery: percent(store.deliveryRate),
              wallet: store.walletBalance != null && store.walletBalance < 0
                ? <Pill tone="danger">{money(store.walletBalance, store.walletCurrency)}</Pill>
                : money(store.walletBalance, store.walletCurrency)
            }
          }))}
        />
      </PanelBody>
    </Panel>
  )
}

export async function NewStoresSection ({ period }: { period: OverviewPeriod }) {
  const { latest } = await getOverviewStores(period)
  return (
    <Panel>
      <PanelHeader
        title="New stores"
        description="Latest stores created"
        action={<Link href="/stores" className={panelLink}>All</Link>}
      />
      <PanelBody>
        {latest.length === 0 && <EmptyState title="No stores yet." />}
        {latest.map((store) => (
          <Link
            key={store.id}
            href={`/stores/${store.id}`}
            className="group flex items-center gap-3 border-t py-2.5 first:border-t-0 first:pt-0"
          >
            <EntityAvatar kind="store" name={store.name} src={store.logoUrl} seed={store.id} />
            <span className="min-w-0 flex-1">
              <b dir="auto" className="block truncate text-left text-[13px] font-semibold group-hover:text-primary-ink">{store.name}</b>
              <small className="block truncate text-xs text-muted-foreground">
                {store.category && <bdi>{store.category}</bdi>}
                {store.category && store.sellerName && ', '}
                {store.sellerName && <bdi>{store.sellerName}</bdi>}
                {!store.category && !store.sellerName && 'No category'}
              </small>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <StatusBadge kind="site" status={store.siteStatus} />
              <time className="text-[11.5px] whitespace-nowrap text-muted-foreground" dateTime={store.createdAt}>{ago(store.createdAt)}</time>
            </span>
          </Link>
        ))}
      </PanelBody>
    </Panel>
  )
}
