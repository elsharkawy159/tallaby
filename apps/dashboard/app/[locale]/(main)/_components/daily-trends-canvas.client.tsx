"use client";

import { useLocale } from "next-intl";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompactNumber, formatDate, formatNumber } from "@/lib/i18n/format";
import { prefersLightMotion } from "@/lib/utils/light-motion.lib";
import type { TrendMetric, TrendPoint } from "./home-trends.lib";

const LINE = "var(--s-primary)";
/** Up to this many days with a figure each get a dot, so a lone day still shows. */
const MAX_DOTS = 31;

/** The recharts part of the daily trends card, loaded as its own chunk by `DailyTrends`. RTL puts the newest day on the left. */
export function DailyTrendsCanvas({
  data,
  metric,
  label,
  unit,
  empty,
}: {
  data: TrendPoint[];
  metric: TrendMetric;
  label: string;
  unit: string;
  empty: boolean;
}) {
  const locale = useLocale();
  const rtl = locale.startsWith("ar");
  const labelOf = (day: string) => formatDate(`${day}T00:00:00`, locale, { day: "numeric", month: "short" });
  const percent = (value: number, digits: number) => formatNumber(value, locale, { style: "percent", maximumFractionDigits: digits });
  const valueOf = (value: number) =>
    metric === "conversion"
      ? percent(value, 1)
      : metric === "aov"
        ? `${formatNumber(value, locale, { maximumFractionDigits: 0 })} ${unit}`
        : formatNumber(value, locale);

  // Thin out x labels on long periods, always keeping the latest day.
  const every = data.length <= 7 ? 1 : Math.ceil(data.length / 6);
  const ticks = data.filter((_, i) => (data.length - 1 - i) % every === 0).map((point) => point.day);
  const dots = data.filter((point) => point[metric] !== null).length <= MAX_DOTS;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 4" className="stroke-(--s-line-soft)" />
        <XAxis
          dataKey="day"
          reversed={rtl}
          ticks={ticks}
          tickFormatter={labelOf}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          className="text-[11px]"
        />
        <YAxis
          orientation={rtl ? "right" : "left"}
          width={44}
          tickLine={false}
          axisLine={false}
          tickCount={5}
          allowDecimals={metric === "conversion"}
          tickFormatter={(value: number) => (metric === "conversion" ? percent(value, 1) : formatCompactNumber(value, locale))}
          className="font-montserrat text-[11px]"
        />
        <Tooltip
          cursor={{ stroke: "var(--border)" }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as TrendPoint | undefined;
            const value = point?.[metric];
            if (!active || !point || value == null) return null;
            return (
              <div className="rounded-[10px] bg-foreground px-2.5 py-2 text-xs leading-normal text-background shadow-lg">
                <div>{labelOf(point.day)}</div>
                {label}: <b className="font-montserrat">{valueOf(value)}</b>
              </div>
            );
          }}
        />
        <Area
          key={metric}
          dataKey={metric}
          type="monotone"
          connectNulls
          stroke={LINE}
          strokeWidth={2}
          fill={LINE}
          fillOpacity={0.08}
          dot={dots && !empty ? { r: 2.5, strokeWidth: 0, fill: LINE, fillOpacity: 1 } : false}
          activeDot={{ r: 5, strokeWidth: 2.5, fill: "var(--card)", stroke: LINE }}
          isAnimationActive={!empty && !prefersLightMotion()}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
