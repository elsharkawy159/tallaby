"use client";

import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/i18n/format";
import type { FunnelStep } from "./reports.lib";

/* Dashboard › Reports › Overview's charts (ROADMAP.md F-15a). Data comes from the server. */

// recharts loads as its own chunk; each chart's sized box holds the space meanwhile.
const FunnelBars = dynamic(() => import("./reports-charts.client").then((m) => m.FunnelBars));
const GovernorateBars = dynamic(() => import("./reports-charts.client").then((m) => m.GovernorateBars));

function ChartTooltip({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[10px] bg-foreground px-2.5 py-2 text-xs leading-normal text-background shadow-lg">{children}</div>
  );
}

const pct = (value: number | null, locale: string) =>
  value === null ? "—" : formatNumber(value, locale, { style: "percent", maximumFractionDigits: 1 });

/** Views → checkouts → orders → delivered as horizontal bars. */
export function FunnelChart({ steps }: { steps: FunnelStep[] }) {
  const t = useTranslations("reports.funnel");
  const locale = useLocale();
  const rtl = locale.startsWith("ar");
  const fills = ["var(--primary)", "color-mix(in oklab, var(--primary) 75%, transparent)", "var(--accent)", "var(--success)"];
  const offset = 4 - steps.length;
  const data = steps.map((s, i) => ({ ...s, label: t(s.key), fill: fills[i + offset] as string }));

  return (
    // LTR box: in an RTL document the axis's text-anchor flips and the labels land on the bars.
    <div dir="ltr" className="h-[220px] w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-surface]:outline-hidden">
      <FunnelBars
        data={data}
        rtl={rtl}
        tooltip={(step) => (
          <ChartTooltip>
            <div>{step.label}</div>
            <b className="font-montserrat">{formatNumber(step.value, locale)}</b>
            {step.fromPrevious !== null && <> · {t("ofPrevious", { percent: pct(step.fromPrevious, locale) })}</>}
          </ChartTooltip>
        )}
      />
    </div>
  );
}

export type GovernorateChartRow = { key: string; label: string; delivered: number; refused: number; cancelled: number; open: number };

/** Orders per governorate (busiest first), stacked by how they ended. */
export function GovernorateChart({ rows }: { rows: GovernorateChartRow[] }) {
  const t = useTranslations("reports.governorates");
  const locale = useLocale();
  const rtl = locale.startsWith("ar");
  const series = [
    { key: "delivered", fill: "var(--success)" },
    { key: "refused", fill: "var(--destructive)" },
    { key: "cancelled", fill: "var(--muted-foreground)" },
    { key: "open", fill: "color-mix(in oklab, var(--primary) 45%, transparent)" },
  ] as const;

  return (
    <div>
      <div
        dir="ltr"
        className="w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-surface]:outline-hidden"
        style={{ height: Math.max(120, rows.length * 34 + 20) }}
      >
        <GovernorateBars
          rows={rows}
          rtl={rtl}
          series={series}
          tooltip={(row) => (
            <ChartTooltip>
              <div className="font-semibold">{row.label}</div>
              {series.map((s) => (
                <div key={s.key}>
                  {t(s.key)}: <b className="font-montserrat">{formatNumber(row[s.key], locale)}</b>
                </div>
              ))}
            </ChartTooltip>
          )}
        />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-sm" style={{ background: s.fill }} aria-hidden />
            {t(s.key)}
          </li>
        ))}
      </ul>
    </div>
  );
}
