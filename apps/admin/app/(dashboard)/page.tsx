import { Suspense } from 'react'
import { Skeleton } from '@workspace/ui/components/skeleton'
import { AnalyticsRefreshButton } from './_components/analytics-refresh-button'
import { PeriodNav, PeriodRangeLabel, readPeriod, type PeriodSearchParams } from './_components/period-nav'
import {
  AttentionSection,
  GrowthSection,
  KpiSection,
  MixSection,
  SnapshotSection,
  StoresSection,
  TrendSection
} from './dashboard.sections'
import { CreditsSection, LeadersSection, RecentTopUpsSection, TopUpsSection } from './dashboard.money'
import {
  OverviewKpisSkeleton,
  OverviewMixSkeleton,
  OverviewPanelSkeleton,
  OverviewSnapshotSkeleton,
  OverviewStoresSkeleton
} from './dashboard.skeleton'

export const instant = true

interface PageProps {
  searchParams: PeriodSearchParams
}

/**
 * Admin home, "Platform overview" (docs/admin-saas.md §3.9). The title, the
 * period links and the refresh button are the static shell; the chosen period
 * (`?range=`) and every section stream in. Each section streams behind its own
 * Suspense boundary, and the analytics queries share one process-wide
 * concurrency limit (analytics.lib.ts `runLimited`). `?range=` picks the period
 * (Cairo days, see resolveOverviewPeriod), compared with the one before; old
 * `7|30|90` links still work.
 */
export default function DashboardPage ({ searchParams }: PageProps) {
  return (
    <div className="mx-auto flex max-w-[1480px] flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold">Platform overview</h2>
          <Suspense fallback={<Skeleton className="mt-1 h-4 w-72 max-w-full" />}>
            <PeriodRange searchParams={searchParams} />
          </Suspense>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Suspense fallback={<PeriodNav active={null} baseHref="/" />}>
            <PeriodNavData searchParams={searchParams} />
          </Suspense>
          <AnalyticsRefreshButton />
        </div>
      </div>

      <Suspense fallback={<OverviewSectionsSkeleton />}>
        <OverviewSections searchParams={searchParams} />
      </Suspense>
    </div>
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

function OverviewSectionsSkeleton () {
  return (
    <>
      <OverviewSnapshotSkeleton />
      <OverviewKpisSkeleton />
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <OverviewPanelSkeleton />
        <OverviewPanelSkeleton />
      </section>
    </>
  )
}

async function OverviewSections ({ searchParams }: PageProps) {
  const { key, period } = await readPeriod(searchParams)

  return (
    <>
      <Suspense fallback={<OverviewSnapshotSkeleton />}>
        <SnapshotSection />
      </Suspense>

      <Suspense key={`kpis-${key}`} fallback={<OverviewKpisSkeleton />}>
        <KpiSection period={period} />
      </Suspense>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Suspense key={`trend-${key}`} fallback={<OverviewPanelSkeleton />}>
          <TrendSection period={period} />
        </Suspense>
        <Suspense fallback={<OverviewPanelSkeleton />}>
          <AttentionSection />
        </Suspense>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Suspense key={`growth-${key}`} fallback={<OverviewPanelSkeleton height="h-[240px]" />}>
          <GrowthSection period={period} />
        </Suspense>
        <Suspense key={`topups-${key}`} fallback={<OverviewPanelSkeleton height="h-[240px]" />}>
          <TopUpsSection period={period} />
        </Suspense>
      </section>

      <Suspense key={`credits-${key}`} fallback={<OverviewPanelSkeleton height="h-72" />}>
        <CreditsSection period={period} />
      </Suspense>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Suspense key={`recent-${key}`} fallback={<OverviewPanelSkeleton height="h-64" />}>
          <RecentTopUpsSection period={period} />
        </Suspense>
        <Suspense fallback={<OverviewPanelSkeleton height="h-64" />}>
          <LeadersSection />
        </Suspense>
      </section>

      <Suspense key={`mix-${key}`} fallback={<OverviewMixSkeleton />}>
        <MixSection period={period} />
      </Suspense>

      <Suspense key={`stores-${key}`} fallback={<OverviewStoresSkeleton />}>
        <StoresSection period={period} />
      </Suspense>
    </>
  )
}
