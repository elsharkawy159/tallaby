import { Suspense } from 'react'
import { AdminPage, PeriodNav, PeriodRangeLabel, readPeriod, Section, type PeriodSearchParams } from '@/components/admin-ui'
import { Skeleton } from '@workspace/ui/components/skeleton'
import { AnalyticsRefreshButton } from './_components/analytics-refresh-button'
import {
  AttentionSection,
  KpiSection,
  NewStoresSection,
  SnapshotSection,
  TopStoresSection,
  TopUpsSection,
  TrendSection
} from './dashboard.sections'
import { OverviewKpisSkeleton, OverviewPanelSkeleton, OverviewSnapshotSkeleton } from './dashboard.skeleton'
import { PushOfferCard } from './_components/layout/push-offer.client'
import { pageMetadata } from './_components/layout/sidebar.config'
import { getVapidPublicKey } from '@/lib/push/admin-push.server'

export const metadata = pageMetadata('/')
export const instant = true

interface PageProps {
  searchParams: PeriodSearchParams
}

/** Wide main column, narrow side column. */
const SPLIT = 'grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'

/**
 * Admin home (docs/admin-saas.md §3.9): the numbers right now, the period's
 * numbers, one sales chart, the work waiting on us, top stores and top-ups.
 * Growth, seller activation and order outcomes are in Analytics; wallet credits
 * are in Wallets › Credits.
 *
 * The title, the period links and the refresh button are the static shell; the
 * chosen period (`?range=`) and every section stream in behind their own
 * Suspense boundary. The analytics queries share one process-wide concurrency
 * limit (analytics.lib.ts `runLimited`). `?range=` picks the period (Cairo days,
 * see resolveOverviewPeriod), compared with the one before; old `7|30|90` links
 * still work.
 */
export default function DashboardPage ({ searchParams }: PageProps) {
  return (
    <AdminPage
      title="Home"
      description={
        <Suspense fallback={<Skeleton className="h-4 w-72 max-w-full" />}>
          <PeriodRange searchParams={searchParams} />
        </Suspense>
      }
      actions={
        <>
          <Suspense fallback={<PeriodNav active={null} baseHref="/" />}>
            <PeriodNavData searchParams={searchParams} />
          </Suspense>
          <AnalyticsRefreshButton />
        </>
      }
    >
      <Suspense fallback={<HomeSkeleton />}>
        <HomeSections searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  )
}

async function PeriodRange ({ searchParams }: PageProps) {
  const { period } = await readPeriod(searchParams)
  return <PeriodRangeLabel period={period} />
}

async function PeriodNavData ({ searchParams }: PageProps) {
  const { key } = await readPeriod(searchParams)
  return <PeriodNav active={key} baseHref="/" />
}

function HomeSkeleton () {
  return (
    <>
      <OverviewSnapshotSkeleton />
      <OverviewKpisSkeleton />
      <section className={SPLIT}>
        <OverviewPanelSkeleton />
        <OverviewPanelSkeleton />
      </section>
    </>
  )
}

async function HomeSections ({ searchParams }: PageProps) {
  const { key, period } = await readPeriod(searchParams)
  const pushPublicKey = getVapidPublicKey()

  return (
    <>
      {pushPublicKey && <PushOfferCard publicKey={pushPublicKey} />}

      <Section fallback={<OverviewSnapshotSkeleton />} error="The numbers right now could not be loaded.">
        <SnapshotSection />
      </Section>

      <Section key={`kpis-${key}`} fallback={<OverviewKpisSkeleton />} error="The numbers of this period could not be loaded.">
        <KpiSection period={period} />
      </Section>

      <section className={SPLIT}>
        <Section key={`trend-${key}`} fallback={<OverviewPanelSkeleton />} error="The sales chart could not be loaded.">
          <TrendSection period={period} />
        </Section>
        <Section fallback={<OverviewPanelSkeleton />} error="The waiting work could not be loaded.">
          <AttentionSection />
        </Section>
      </section>

      <section className={SPLIT}>
        <Section key={`stores-${key}`} fallback={<OverviewPanelSkeleton height="h-72" />} error="The top stores could not be loaded.">
          <TopStoresSection period={period} />
        </Section>
        <Section key={`new-${key}`} fallback={<OverviewPanelSkeleton height="h-72" />} error="The new stores could not be loaded.">
          <NewStoresSection period={period} />
        </Section>
      </section>

      <Section key={`topups-${key}`} fallback={<OverviewPanelSkeleton height="h-24" />} error="The top-ups could not be loaded.">
        <TopUpsSection period={period} />
      </Section>
    </>
  )
}
