import { io } from 'next/cache'
import Link from 'next/link'
import { cn } from '@workspace/ui/lib/utils'
import { parseOverviewPeriodKey, periodLabel, resolveOverviewPeriod } from '@/lib/analytics/overview.lib'
import {
  DEFAULT_OVERVIEW_PERIOD,
  OVERVIEW_PERIOD_GROUPS,
  type OverviewPeriod,
  type OverviewPeriodKey
} from '@/lib/analytics/overview.types'

export type PeriodSearchParams = Promise<Record<string, string | string[] | undefined>>

/** The `?range=` period of a page (Cairo days). */
export async function readPeriod (searchParams: PeriodSearchParams): Promise<{ key: OverviewPeriodKey, period: OverviewPeriod }> {
  const key = parseOverviewPeriodKey((await searchParams).range)
  // Today is the visit's, never the prerender's.
  await io()
  return { key, period: resolveOverviewPeriod(key, new Date()) }
}

/** "Nov 26 – Dec 25, 2026 , compared with Oct 27 – Nov 25". */
export function PeriodRangeLabel ({ period }: { period: OverviewPeriod }) {
  return (
    <p className="text-[13px] text-muted-foreground tabular-nums">
      <b className="font-semibold text-foreground">{period.rangeLabel}</b>, compared with {period.prevLabel}
    </p>
  )
}

/** The period links; `active` is null in the static shell (no link marked yet). `keep` carries other params over. */
export function PeriodNav ({ active, baseHref, keep }: {
  active: OverviewPeriodKey | null
  baseHref: string
  keep?: Record<string, string | undefined>
}) {
  const href = (option: OverviewPeriodKey) => {
    const query = new URLSearchParams()
    for (const [name, value] of Object.entries(keep ?? {})) if (value) query.set(name, value)
    if (option !== DEFAULT_OVERVIEW_PERIOD) query.set('range', option)
    const qs = query.toString()
    return qs ? `${baseHref}?${qs}` : baseHref
  }

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Period">
      {OVERVIEW_PERIOD_GROUPS.map((group, g) => (
        <div key={g} className="inline-flex flex-wrap gap-0.5 rounded-[11px] border bg-card p-[3px]">
          {group.map((option) => (
            <Link
              key={option}
              href={href(option)}
              aria-current={option === active ? 'page' : undefined}
              className={cn(
                'flex h-8 items-center rounded-lg px-2.5 text-[13px] whitespace-nowrap text-muted-foreground hover:text-foreground sm:px-3',
                option === active && 'bg-primary-soft font-semibold text-primary-ink hover:text-primary-ink'
              )}
            >
              {periodLabel(option)}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}
