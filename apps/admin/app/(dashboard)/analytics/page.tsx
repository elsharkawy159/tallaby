import { Suspense } from 'react'
import { getAdminAnalytics } from '@/lib/analytics/analytics.server'
import { AnalyticsRefreshButton } from '../_components/analytics-refresh-button'
import { ChartCardSkeleton, MetricsSkeleton } from '../dashboard.skeleton'
import { AnalyticsDashboard } from './analytics.client'

export const instant = true

/**
 * This page's dashboard is a single client component that needs every series
 * at once, so the fetch cannot be split the way the main dashboard is. It can
 * still stream: the header renders immediately and the Suspense boundary keeps
 * the (slower) commerce queries off the critical path.
 */
export default function AnalyticsPage () {
  return (
    <>
      <div className="mb-6 flex items-center justify-end">
        <AnalyticsRefreshButton />
      </div>
      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsData />
      </Suspense>
    </>
  )
}

async function AnalyticsData () {
  const data = await getAdminAnalytics()
  return <AnalyticsDashboard data={data} />
}

function AnalyticsSkeleton () {
  return (
    <div className="space-y-6">
      <MetricsSkeleton />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
    </div>
  )
}
