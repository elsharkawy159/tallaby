import { Suspense, type ReactNode } from 'react'
import {
  AdminPage,
  PeriodNav,
  PeriodRangeLabel,
  pickTab,
  readPeriod,
  Section,
  UrlTabs,
  type PeriodSearchParams
} from '@/components/admin-ui'
import { Skeleton } from '@workspace/ui/components/skeleton'
import { ANALYTICS_TABS, type AnalyticsTab } from '@/lib/analytics/analytics.types'
import { DEFAULT_OVERVIEW_PERIOD, type OverviewPeriod } from '@/lib/analytics/overview.types'
import { AnalyticsRefreshButton } from '../_components/analytics-refresh-button'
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
import { GrowthTab } from './growth.sections'
import { pageMetadata } from '../_components/layout/sidebar.config'

export const metadata = pageMetadata('/analytics')
export const instant = true

interface PageProps {
  searchParams: PeriodSearchParams
}

const TABS: Record<AnalyticsTab, { label: string, Content: (props: { period: OverviewPeriod }) => Promise<ReactNode> }> = {
  sales: { label: 'Sales', Content: SalesTab },
  customers: { label: 'Customers', Content: CustomersTab },
  products: { label: 'Products', Content: ProductsTab },
  stores: { label: 'Stores', Content: StoresTab },
  categories: { label: 'Categories', Content: CategoriesTab },
  growth: { label: 'Growth', Content: GrowthTab }
}

/**
 * Sales, customers and growth. The period (`?range=`) works like the overview's and the tab
 * is in the URL too (`?tab=`), so only the open tab's queries run. The title
 * and period links are the static shell; everything else streams.
 */
export default function AnalyticsPage ({ searchParams }: PageProps) {
  return (
    <AdminPage
      title="Analytics"
      description={
        <Suspense fallback={<Skeleton className="h-4 w-72 max-w-full" />}>
          <PeriodRange searchParams={searchParams} />
        </Suspense>
      }
      actions={
        <>
          <Suspense fallback={<PeriodNav active={null} baseHref="/analytics" />}>
            <PeriodNavData searchParams={searchParams} />
          </Suspense>
          <AnalyticsRefreshButton />
        </>
      }
    >
      <Suspense fallback={<><AnalyticsKpisSkeleton /><OverviewPanelSkeleton /></>}>
        <AnalyticsContent searchParams={searchParams} />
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
  const tab = pickTab((await searchParams).tab, ANALYTICS_TABS)
  return <PeriodNav active={key} baseHref="/analytics" keep={{ tab: tab === ANALYTICS_TABS[0] ? undefined : tab }} />
}

async function AnalyticsContent ({ searchParams }: PageProps) {
  const { key, period } = await readPeriod(searchParams)
  const tab = pickTab((await searchParams).tab, ANALYTICS_TABS)
  const { Content } = TABS[tab]
  return (
    <>
      <Section key={`kpis-${key}`} fallback={<AnalyticsKpisSkeleton />} error="The numbers of this period could not be loaded.">
        <AnalyticsKpis period={period} />
      </Section>
      <UrlTabs
        baseHref="/analytics"
        active={tab}
        tabs={ANALYTICS_TABS.map((name) => ({ key: name, label: TABS[name].label }))}
        keep={{ range: key === DEFAULT_OVERVIEW_PERIOD ? null : key }}
      />
      <Section key={`${tab}-${key}`} fallback={<OverviewPanelSkeleton />} error="This tab could not be loaded.">
        <Content period={period} />
      </Section>
    </>
  )
}
