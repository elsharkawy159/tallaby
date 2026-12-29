"use client";

import { useLocale } from "next-intl";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompactNumber, formatDate, formatNumber } from "@/lib/i18n/format";
import type { TrendChartProps } from "./trend-chart.client";

const NOW = "var(--s-primary)";
const BEFORE = "var(--s-faint)";

/** The recharts part of TrendChart, loaded as its own chunk. It fills the sized box around it. */
export function TrendChartCanvas({ points, kind, unit, currentLabel, previousLabel }: TrendChartProps) {
  const locale = useLocale();
  const rtl = locale.startsWith("ar");
  const dayText = (day: string) => formatDate(`${day}T00:00:00`, locale, { day: "numeric", month: "short" });
  const valueText = (value: number | null) =>
    value === null
      ? "—"
      : kind === "percent"
        ? formatNumber(value, locale, { style: "percent", maximumFractionDigits: 1 })
        : `${formatNumber(value, locale, { maximumFractionDigits: 0 })}${unit ? ` ${unit}` : ""}`;
  // The chart's box is LTR, so an Arabic label needs its own direction ("30 ديسمبر", not "ديسمبر 30").
  const label = (text: string) => (rtl ? `\u2067${text}\u2069` : text);
  // Thin out the days on a long period, always keeping the latest.
  const every = Math.max(1, Math.ceil(points.length / 7));
  const ticks = points.filter((_, i) => (points.length - 1 - i) % every === 0).map((p) => p.day);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={points} margin={{ top: 10, right: 4, left: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 4" className="stroke-(--s-line-soft)" />
        <XAxis dataKey="day" reversed={rtl} ticks={ticks} tickFormatter={(day: string) => label(dayText(day))} tickLine={false} axisLine={false} tickMargin={8} className="text-[11px]" />
        <YAxis
          orientation={rtl ? "right" : "left"}
          width={48}
          allowDecimals={kind === "percent"}
          tickLine={false}
          axisLine={false}
          tickCount={5}
          tickFormatter={(v: number) =>
            label(kind === "percent" ? formatNumber(v, locale, { style: "percent", maximumFractionDigits: 1 }) : formatCompactNumber(v, locale))
          }
          className="font-montserrat text-[11px]"
        />
        <Tooltip
          cursor={{ stroke: "var(--s-line)" }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as TrendChartProps["points"][number] | undefined;
            if (!active || !point) return null;
            return (
              <div dir={rtl ? "rtl" : "ltr"} className="rounded-[10px] bg-(--s-solid) px-2.5 py-2 text-xs leading-relaxed text-(--s-solid-fg) shadow-(--s-shadow-menu)">
                <div className="sr-only">{currentLabel}</div>
                <div>
                  {dayText(point.day)}: <b>{valueText(point.value)}</b>
                </div>
                <div className="sr-only">{previousLabel}</div>
                <div className="opacity-75">
                  {dayText(point.previousDay)}: {valueText(point.previous)}
                </div>
              </div>
            );
          }}
        />
        <Line dataKey="previous" type="monotone" stroke={BEFORE} strokeWidth={2} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />
        <Area
          dataKey="value"
          type="monotone"
          stroke={NOW}
          strokeWidth={2.25}
          fill={NOW}
          fillOpacity={0.08}
          dot={points.length === 1}
          activeDot={{ r: 5, strokeWidth: 2.5, fill: "var(--card)", stroke: NOW }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
