"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Chip, Chips, Note } from "@/components/seller-ui";
import { formatDate } from "@/lib/i18n/format";
import { TREND_METRICS, type TrendMetric, type TrendPoint } from "./home-trends.lib";

// recharts loads as its own chunk; the sized box below holds the space meanwhile.
const DailyTrendsCanvas = dynamic(() => import("./daily-trends-canvas.client").then((m) => m.DailyTrendsCanvas));

/** One line for the picked figure. The four have different scales, so they never share a chart. */
export function DailyTrends({
  data,
  totals,
  unit,
  checkoutsFrom,
  keptDays,
  visitsState,
}: {
  data: TrendPoint[];
  /** The whole period's figure for each metric, ready to show. */
  totals: Record<TrendMetric, string>;
  /** The currency of the average order. */
  unit: string;
  /** The first day with a full checkout count, when the period starts before it. */
  checkoutsFrom: string | null;
  keptDays: number;
  visitsState: "ok" | "storesOnly" | "visitsUnavailable";
}) {
  const t = useTranslations("home.trends");
  const locale = useLocale();
  const [metric, setMetric] = useState<TrendMetric>("visits");

  const needsVisits = metric === "visits" || metric === "conversion";
  const empty = data.every((point) => !point[metric]);
  const emptyText = needsVisits && visitsState !== "ok" ? t(visitsState) : t("empty");
  const label = t(metric);

  return (
    <div className="px-(--s-pad-card) pb-[18px] pt-3.5 max-[600px]:px-4">
      <Chips role="group" aria-label={t("metric")}>
        {TREND_METRICS.map((key) => (
          <Chip key={key} pressed={key === metric} onClick={() => setMetric(key)}>
            {t(key)}
          </Chip>
        ))}
      </Chips>

      <div className="mt-3.5 flex flex-col">
        <small className="text-xs text-(--s-subtle)">{label}</small>
        <b className="font-montserrat text-xl font-bold text-(--s-ink) tabular-nums">{totals[metric]}</b>
      </div>

      <div className="relative mt-2">
        {/* The y-axis numbers read left to right in Arabic too: inherited RTL would draw them over the first day. */}
        <div
          role="img"
          aria-label={t("summary", { metric: label, value: totals[metric] })}
          className="h-[220px] w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-faint [&_.recharts-surface]:outline-hidden [&_.recharts-surface]:overflow-visible [&_.recharts-yAxis-tick-labels]:[direction:ltr]"
        >
          <DailyTrendsCanvas data={data} metric={metric} label={label} unit={unit} empty={empty} />
        </div>
        {empty && (
          <p className="pointer-events-none absolute inset-x-0 bottom-10 top-0 grid place-items-center text-center text-[13px] text-(--s-subtle)">
            {emptyText}
          </p>
        )}
      </div>

      {metric === "checkouts" && checkoutsFrom && (
        <Note className="mt-3 text-xs">
          {t("kept", {
            days: keptDays,
            day: formatDate(new Date(`${checkoutsFrom}T12:00:00Z`), locale, { day: "numeric", month: "long", timeZone: "UTC" }),
          })}
        </Note>
      )}
    </div>
  );
}
