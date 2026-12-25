import { Suspense, type ReactNode } from 'react'
import { Skeleton } from '@workspace/ui/components/skeleton'
import { ANALYTICS_TABS, type AnalyticsTab } from '@/lib/analytics/analytics.types'
import { DEFAULT_OVERVIEW_PERIOD, type OverviewPeriod } from '@/lib/analytics/overview.types'
import { AnalyticsRefreshButton } from '../_components/analytics-refresh-button'
import { PeriodNav, PeriodRangeLabel, readPeriod, type PeriodSearchParams } from '../_components/period-nav'
import { pickTab, UrlTabs } from '../_components/url-tabs'
import { OverviewPanelSkeleton } from '../dashboard.skeleton'
import {
  AnalyticsKpis,
  AnalyticsKpisSkeleton,
  CategoriesTab,
  CustomersTab,
  ProductsTab,
  SalesTab,
  StoresTab
} from './analytics.sections'

export const instant = true

interface PageProps {
  searchParams: PeriodSearchParams
}

const TABS: Record<AnalyticsTab, { label: string, Content: (props: { period: OverviewPeriod }) => Promise<ReactNode> }> = {
  sales: { label: 'Sales', Content: SalesTab },
  customers: { label: 'Customers', Content: CustomersTab },
  products: { label: 'Products', Content: ProductsTab },
  stores: { label: 'Stores', Content: StoresTab },
  categories: { label: 'Categories', Content: CategoriesTab }
}

/**
 * Sales analytics. The period (`?range=`) works like the overview's and the tab
 * is in the URL too (`?tab=`), so only the open tab's queries run. The title
 * and period links are the static shell; everything else streams.
 */
export default function AnalyticsPage ({ searchParams }: PageProps) {
  return (
    <div className="mx-auto flex max-w-[1480px] flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold">Sales analytics</h2>
          <Suspense fallback={<Skeleton className="mt-1 h-4 w-72 max-w-full" />}>
            <PeriodRange searchParams={searchParams} />
          </Suspense>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Suspense fallback={<PeriodNav active={null} baseHref="/analytics" />}>
            <PeriodNavData searchParams={searchParams} />
          </Suspense>
          <AnalyticsRefreshButton />
        </div>
      </div>

      <Suspense fallback={<><AnalyticsKpisSkeleton /><OverviewPanelSkeleton /></>}>
        <AnalyticsContent searchParams={searchParams} />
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
  const tab = pickTab((await searchParams).tab, ANALYTICS_TABS)
  return <PeriodNav active={key} baseHref="/analytics" keep={{ tab: tab === ANALYTICS_TABS[0] ? undefined : tab }} />
}

async function AnalyticsContent ({ searchParams }: PageProps) {
  const { key, period } = await readPeriod(searchParams)
  const tab = pickTab((await searchParams).tab, ANALYTICS_TABS)
  const { Content } = TABS[tab]
  return (
    <>
      <Suspense key={`kpis-${key}`} fallback={<AnalyticsKpisSkeleton />}>
        <AnalyticsKpis period={period} />
      </Suspense>
      <UrlTabs
        baseHref="/analytics"
        active={tab}
        tabs={ANALYTICS_TABS.map((name) => ({ key: name, label: TABS[name].label }))}
        keep={{ range: key === DEFAULT_OVERVIEW_PERIOD ? null : key }}
      />
      <Suspense key={`${tab}-${key}`} fallback={<OverviewPanelSkeleton />}>
        <Content period={period} />
      </Suspense>
    </>
  )
}
