import { Skeleton } from '@workspace/ui/components/skeleton'

/**
 * One skeleton per streamed section of the dashboard. Each mirrors the shape
 * and height of the real content so sections swap in without the page jumping.
 */

/* Platform overview (admin home) skeletons, one per streamed section. */

const panel = 'rounded-[14px] border bg-card'

/** "Right now": four point-in-time tiles. */
export function OverviewSnapshotSkeleton () {
  return (
    <div className="flex flex-col gap-2.5">
      <Skeleton className="h-3.5 w-20" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${panel} space-y-2.5 px-[18px] py-4`}>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Twelve period KPI tiles. */
export function OverviewKpisSkeleton () {
  return (
    <div className="flex flex-col gap-2.5">
      <Skeleton className="h-3.5 w-48" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className={`${panel} space-y-2 px-4 py-3.5`}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-3.5 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function OverviewPanelSkeleton ({ height = 'h-[360px]', className = '' }: { height?: string, className?: string }) {
  return (
    <div className={`${panel} space-y-4 p-5 ${className}`}>
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-3 w-56" />
      <Skeleton className={`${height} w-full`} />
    </div>
  )
}

export function OverviewMixSkeleton () {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <OverviewPanelSkeleton height="h-52" />
      <OverviewPanelSkeleton height="h-52" />
    </div>
  )
}

export function OverviewStoresSkeleton () {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <OverviewPanelSkeleton height="h-72" />
      <OverviewPanelSkeleton height="h-72" />
    </div>
  )
}
