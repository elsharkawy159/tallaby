'use client'

import { useRef, useState } from 'react'
import { formatCurrency } from '@workspace/lib'
import { compactNumber, niceTicks, tickIndexes, type ChartUnit } from '@/lib/analytics/chart.lib'
import { useContainerSize } from '../_components/charts/use-container-size'

interface BarSeries {
  name: string
  /** One value per label. */
  values: number[]
  tone: 'primary' | 'accent'
}

const HEIGHT = 240
const PAD = { left: 44, right: 4, top: 10, bottom: 26 }
const FILL: Record<BarSeries['tone'], string> = { primary: 'var(--primary)', accent: 'var(--accent)' }

/**
 * Bars per period bucket (stacked when there are two series). The unit decides
 * the axis and the tooltip, so a count never reads as money.
 */
export function PeriodBars ({ labels, series, unit, empty }: {
  labels: string[]
  series: BarSeries[]
  unit: ChartUnit
  empty: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const width = useContainerSize(ref)?.width ?? 0
  const [hover, setHover] = useState<number | null>(null)

  const n = labels.length
  const totals = labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0))
  const ticks = niceTicks(Math.max(0, ...totals), unit)
  const max = ticks[ticks.length - 1]!
  const innerW = Math.max(0, width - PAD.left - PAD.right)
  const slot = innerW / Math.max(n, 1)
  const barW = Math.max(1.5, Math.min(slot * 0.68, 28))
  const Y = (value: number) => PAD.top + (1 - value / max) * (HEIGHT - PAD.top - PAD.bottom)
  const centre = (i: number) => PAD.left + slot * (i + 0.5)
  const format = (value: number) => (unit === 'egp' ? formatCurrency(value) : value.toLocaleString('en-US'))
  const hasData = totals.some((total) => total > 0)

  const track = (event: React.PointerEvent<SVGRectElement>) => {
    const left = event.currentTarget.getBoundingClientRect().left
    setHover(Math.max(0, Math.min(n - 1, Math.floor((event.clientX - left) / slot))))
  }

  return (
    <div className="relative">
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <i className="inline-block size-2.5 rounded-[3px]" style={{ background: FILL[s.tone] }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div ref={ref} className="relative h-[240px] overflow-hidden">
        {innerW > 0 && n > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden>
            {hasData && ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={Y(tick)} y2={Y(tick)} stroke="var(--border)" strokeDasharray={tick ? '3 4' : undefined} />
                <text x={PAD.left - 8} y={Y(tick) + 4} textAnchor="end" fontSize="11" fill="var(--muted-foreground)">
                  {compactNumber(tick)}
                </text>
              </g>
            ))}
            {tickIndexes(n, width < 560 ? 4 : 7).map((i) => (
              <text
                key={i}
                x={Math.min(centre(i), width - 20)}
                y={HEIGHT - 6}
                textAnchor="middle"
                fontSize="11"
                fill="var(--muted-foreground)"
              >
                {labels[i]!.replace(/^Week of /, '')}
              </text>
            ))}
            {hover != null && (
              <rect x={PAD.left + slot * hover} y={PAD.top} width={slot} height={Y(0) - PAD.top} fill="var(--muted)" />
            )}
            {labels.map((_, i) => {
              let base = 0
              return series.map((s) => {
                const value = s.values[i] ?? 0
                if (value <= 0) return null
                const bottom = Y(base)
                const gap = base > 0 ? 2 : 0
                base += value
                return (
                  <rect
                    key={`${i}-${s.name}`}
                    x={centre(i) - barW / 2}
                    y={Y(base)}
                    width={barW}
                    height={Math.max(1, bottom - Y(base) - gap)}
                    rx={Math.min(3, barW / 3)}
                    fill={FILL[s.tone]}
                  />
                )
              })
            })}
            <rect
              x={PAD.left}
              y={0}
              width={innerW}
              height={HEIGHT}
              fill="transparent"
              onPointerDown={track}
              onPointerMove={track}
              onPointerLeave={() => setHover(null)}
            />
          </svg>
        )}
        {width > 0 && !hasData && (
          <p className="pointer-events-none absolute inset-x-0 top-[40%] text-center text-sm text-muted-foreground">{empty}</p>
        )}
        {hasData && hover != null && (
          <div
            className="pointer-events-none absolute top-1 z-10 rounded-lg border bg-popover px-2.5 py-2 text-xs whitespace-nowrap text-popover-foreground shadow-lg tabular-nums"
            style={centre(hover) > width / 2
              ? { right: width - centre(hover) + slot / 2 + 8 }
              : { left: centre(hover) + slot / 2 + 8 }}
          >
            <b className="mb-1 block">{labels[hover]}</b>
            {series.map((s) => (
              <span key={s.name} className="flex items-center gap-1.5">
                <i className="inline-block size-2 rounded-[2px]" style={{ background: FILL[s.tone] }} />
                {s.name}
                <b className="ml-auto pl-3">{format(s.values[hover] ?? 0)}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      {/* The same numbers for screen readers. */}
      <div className="sr-only">
        <table>
          <thead>
            <tr><th>Period</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr>
          </thead>
          <tbody>
            {labels.map((label, i) => (
              <tr key={label}><th scope="row">{label}</th>{series.map((s) => <td key={s.name}>{format(s.values[i] ?? 0)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
