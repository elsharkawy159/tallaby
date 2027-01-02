'use client'

import { useLiveNotifications } from './notifications-live.client'

/** How many people have dashboard.tallaby.com open now (ROADMAP.md F-215h). Nothing while the number isn't known. */
export function OnlineNow() {
  const { online } = useLiveNotifications()
  if (online === null) return null
  const label = `${online} ${online === 1 ? 'person' : 'people'} on dashboard.tallaby.com now`
  return (
    <span
      role="status"
      aria-label={label}
      title={label}
      className="flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap tabular-nums"
    >
      <span aria-hidden className={online > 0 ? 'size-2 rounded-full bg-success' : 'size-2 rounded-full bg-muted-foreground/40'} />
      {online}
      <span className="hidden sm:inline">on the dashboard</span>
    </span>
  )
}
