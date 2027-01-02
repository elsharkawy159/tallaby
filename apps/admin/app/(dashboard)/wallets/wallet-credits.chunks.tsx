import { io } from 'next/cache'
import Link from 'next/link'
import { Skeleton } from '@workspace/ui/components/skeleton'
import {
  AdminTable,
  dateTime,
  EmptyState,
  money,
  number,
  Panel,
  PanelBody,
  PanelHeader,
  PeriodNav,
  PeriodRangeLabel,
  Pill,
  Section,
  type AdminTableColumn
} from '@/components/admin-ui'
import { cn } from '@workspace/ui/lib/utils'
import { getAdminCredits, getLargestWallets, getRecentTopUps } from '@/lib/analytics/overview-money.server'
import { parseOverviewPeriodKey, resolveOverviewPeriod } from '@/lib/analytics/overview.lib'
import type { OverviewAdminCredit, OverviewPeriod } from '@/lib/analytics/overview.types'
import { topUpProviderLabel } from './store-wallets.lib'

/**
 * Wallets › Credits: what the team put in wallets by hand, who paid afterwards,
 * recent top-ups and the largest balances. Read-only; it was on the admin home
 * before. The period is `?range=`, as on Home.
 */
export async function WalletCredits ({ range }: { range: string | string[] | undefined }) {
  const key = parseOverviewPeriodKey(range)
  // Today is the visit's, never the prerender's.
  await io()
  const period = resolveOverviewPeriod(key, new Date())
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodRangeLabel period={period} />
        <PeriodNav active={key} baseHref="/wallets" keep={{ tab: 'credits' }} />
      </div>
      <Section key={`credits-${key}`} fallback={<Loading />} error="The credits could not be loaded.">
        <CreditPanels period={period} />
      </Section>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section key={`recent-${key}`} fallback={<Loading />} error="The recent top-ups could not be loaded.">
          <RecentTopUpsPanel period={period} />
        </Section>
        <Section fallback={<Loading />} error="The largest balances could not be loaded.">
          <LargestWalletsPanel />
        </Section>
      </div>
    </div>
  )
}

const Loading = () => <Skeleton className="h-64 w-full rounded-[14px]" />
const panelLink = 'text-[13px] font-semibold whitespace-nowrap text-primary-ink hover:underline'

function Seller ({ sellerId, sellerName, storeName }: { sellerId: string, sellerName: string, storeName: string | null }) {
  return (
    <Link href={`/sellers/${sellerId}`} className="group block max-w-[150px]">
      <b dir="auto" className="block truncate text-left font-semibold group-hover:text-primary-ink" title={sellerName}>{sellerName}</b>
      {storeName && storeName !== sellerName && (
        <small dir="auto" className="block truncate text-left text-xs text-muted-foreground">{storeName}</small>
      )}
    </Link>
  )
}

const amountTone = (value: number) => cn('font-semibold', value > 0 && 'text-success', value < 0 && 'text-destructive-foreground')

function creditCells (row: OverviewAdminCredit) {
  return {
    seller: <Seller sellerId={row.sellerId} sellerName={row.sellerName} storeName={row.storeName} />,
    amount: (
      <span className={amountTone(row.amount)}>
        {row.amount > 0 && '+'}{money(row.amount, row.currency)}
      </span>
    ),
    reason: row.reason
      ? <span className="block max-w-[240px] truncate text-muted-foreground" title={row.reason}>{row.reason}</span>
      : '—',
    by: <span className="block max-w-[180px] truncate text-muted-foreground">{row.adminName ?? 'System'}</span>,
    date: <time dateTime={row.createdAt}>{dateTime(row.createdAt)}</time>,
    wallet: (
      <span className={cn(row.walletBalance != null && row.walletBalance < 0 && 'text-destructive-foreground')}>
        {money(row.walletBalance, row.walletCurrency)}
      </span>
    ),
    since: row.paidSince ? <Pill tone="success">Yes</Pill> : <Pill>No</Pill>
  }
}

const CREDIT_COLUMNS: AdminTableColumn[] = [
  { id: 'seller', header: 'Seller' },
  { id: 'amount', header: 'Amount', align: 'end' },
  { id: 'reason', header: 'Reason' },
  { id: 'by', header: 'By' },
  { id: 'date', header: 'Date' },
  { id: 'wallet', header: 'Wallet now', align: 'end' },
  { id: 'since', header: 'Topped up since' }
]
const FIVE_COLUMNS = CREDIT_COLUMNS.filter((column) => !['amount', 'reason'].includes(column.id))

async function CreditPanels ({ period }: { period: OverviewPeriod }) {
  const { credits, fiveDollar } = await getAdminCredits(period)
  return (
    <>
      <Panel>
        <PanelHeader
          title="Admin wallet changes"
          description="Made from the admin this period, latest 10"
          action={<Link href="/wallets?tab=ledger&type=adjustment" className={panelLink}>View ledger</Link>}
        />
        <PanelBody className="px-2 sm:px-2">
          <AdminTable
            columns={CREDIT_COLUMNS}
            emptyMessage="No manual wallet changes in this period."
            rows={credits.map((row) => ({ id: row.id, cells: creditCells(row) }))}
          />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader
          title="Old 5 USD credits"
          description={
            <>
              All time, newest first. <b className="font-semibold text-foreground">{number(fiveDollar.sellers)} sellers</b> got one,{' '}
              <b className={cn('font-semibold', fiveDollar.paidSince > 0 ? 'text-success' : 'text-foreground')}>{number(fiveDollar.paidSince)} paid a top-up afterwards</b>.
            </>
          }
        />
        <PanelBody className="max-h-[520px] overflow-y-auto px-2 sm:px-2">
          <AdminTable
            columns={FIVE_COLUMNS}
            emptyMessage="No 5 USD credits from the dashboard."
            rows={fiveDollar.credits.map((row) => ({ id: row.id, cells: creditCells(row) }))}
          />
        </PanelBody>
      </Panel>
    </>
  )
}

async function RecentTopUpsPanel ({ period }: { period: OverviewPeriod }) {
  const topUps = await getRecentTopUps(period)
  return (
    <Panel>
      <PanelHeader
        title="Recent top-ups"
        description="Succeeded this period, newest first. Tallaby's test account is left out."
        action={<Link href="/wallets?tab=topups&status=succeeded" className={panelLink}>View all</Link>}
      />
      <PanelBody className="px-2 sm:px-2">
        <AdminTable
          emptyMessage="No succeeded top-ups in this period."
          columns={[
            { id: 'seller', header: 'Seller' },
            { id: 'method', header: 'Method' },
            { id: 'paid', header: 'Paid', align: 'end' },
            { id: 'credited', header: 'Credited', align: 'end' },
            { id: 'date', header: 'Date' },
            { id: 'first', header: '' }
          ]}
          rows={topUps.map((row) => ({
            id: row.id,
            cells: {
              seller: <Seller sellerId={row.sellerId} sellerName={row.sellerName} storeName={row.storeName} />,
              method: topUpProviderLabel(row.provider),
              paid: money(row.paid),
              credited: <b className="font-semibold text-success">{money(row.credited, row.creditCurrency)}</b>,
              date: <time dateTime={row.createdAt}>{dateTime(row.createdAt)}</time>,
              first: row.first && <Pill tone="success">First top-up</Pill>
            }
          }))}
        />
      </PanelBody>
    </Panel>
  )
}

async function LargestWalletsPanel () {
  const leaders = await getLargestWallets()
  return (
    <Panel>
      <PanelHeader
        title="Largest wallet balances"
        description="Right now, above zero"
        action={<Link href="/wallets?balance=positive" className={panelLink}>All</Link>}
      />
      <PanelBody>
        {leaders.length === 0 && <EmptyState title="No wallet above zero." />}
        {leaders.map((row) => (
          <div key={row.sellerId} className="flex items-center gap-3 border-t py-2.5 text-[13px] first:border-t-0 first:pt-0">
            <div className="min-w-0">
              <Seller sellerId={row.sellerId} sellerName={row.sellerName} storeName={row.storeName} />
            </div>
            {!row.paidTopUp && <Pill tone="warning">Credit only</Pill>}
            <b className="ml-auto shrink-0 font-bold tabular-nums">{money(row.balance, row.currency)}</b>
          </div>
        ))}
      </PanelBody>
    </Panel>
  )
}
