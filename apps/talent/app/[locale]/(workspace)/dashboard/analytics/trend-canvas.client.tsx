"use client";

import { useLocale } from "next-intl";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { FreelancerDay } from "@workspace/lib/freelancers/server";
import { formatDay, formatNumber } from "@/lib/i18n/format.lib";
import { axisSteps } from "./analytics.lib";
import { SERIES_COLORS, type Series } from "./trend-chart.client";

const TICK = { fontSize: 11, fill: "var(--s-subtle)" };

/** The recharts part of `TrendChart`, loaded as its own chunk. In Arabic the newest day is on the left. */
export function TrendCanvas({ data, series, label }: { data: FreelancerDay[]; series: Series[]; label: string }) {
  const locale = useLocale();
  const rtl = locale.startsWith("ar");
  // Fewer day labels on long periods, always keeping the latest.
  const every = data.length <= 7 ? 1 : Math.ceil(data.length / 6);
  const ticks = data.filter((_, index) => (data.length - 1 - index) % every === 0).map((point) => point.day);
  const steps = axisSteps(Math.max(...data.flatMap((point) => series.map(({ key }) => point[key]))));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 12, left: 12, bottom: 0 }} title={label}>
        <CartesianGrid vertical={false} className="stroke-(--s-line-soft)" />
        <XAxis dataKey="day" reversed={rtl} ticks={ticks} tickFormatter={(day: string) => formatDay(day, locale)} tickLine={false} axisLine={false} tickMargin={8} interval="preserveEnd" tick={TICK} />
        <YAxis orientation={rtl ? "right" : "left"} width={36} tickLine={false} axisLine={false} ticks={steps} domain={[0, steps.at(-1)!]} tickFormatter={(value: number) => formatNumber(value, locale)} tick={TICK} />
        <Tooltip
          cursor={{ stroke: "var(--s-field-strong)" }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as FreelancerDay | undefined;
            if (!active || !point) return null;
            return (
              <div dir={rtl ? "rtl" : "ltr"} className="flex flex-col gap-1 rounded-[10px] border border-(--s-line) bg-(--s-surface) px-3 py-2 text-xs text-(--s-muted) shadow-(--s-shadow-menu)">
                <span>{formatDay(point.day, locale)}</span>
                {series.map(({ key, label: name }, index) => (
                  <span key={key} className="flex items-center gap-2">
                    <i aria-hidden className="h-[3px] w-3 rounded-full" style={{ background: SERIES_COLORS[index] }} />
                    <b className="text-[13px] font-bold text-(--s-ink)">{formatNumber(point[key], locale)}</b>
                    {name}
                  </span>
                ))}
              </div>
            );
          }}
        />
        {series.map(({ key }, index) => (
          <Area
            key={key}
            dataKey={key}
            type="linear"
            stroke={SERIES_COLORS[index]}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill={SERIES_COLORS[index]}
            fillOpacity={series.length === 1 ? 0.1 : 0}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--s-surface)", fill: SERIES_COLORS[index] }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
