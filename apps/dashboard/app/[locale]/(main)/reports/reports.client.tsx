"use client";

import { useOptimistic } from "react";
import { useTransition } from "@/hooks/use-transition";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { formatNumber } from "@/lib/i18n/format";
import { PILL_SELECT } from "../orders/orders-ui";
import { REPORT_RANGES, type FunnelStep, type ReportRange, type SourceRow } from "./reports.lib";

/* Dashboard › Reports controls and charts (ROADMAP.md F-15a). Data comes from the server. */

/**
 * Store + period pickers. Both live in the URL (`/stores/<id>/insights/reports?range=30`,
 * F-145d) so the server renders the right report; the store is re-checked there
 * against the session's seller. The old report stays on screen, dimmed, while the new one loads.
 */
export function ReportsShell({
  stores,
  storeId,
  range,
  children,
}: {
  stores: { id: string; name: string }[];
  storeId: string | null;
  range: ReportRange;
  children: React.ReactNode;
}) {
  const t = useTranslations("reports");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [view, setView] = useOptimistic({ storeId, range });

  const go = (next: { storeId: string | null; range: ReportRange }) => {
    startTransition(() => {
      setView(next);
      const params = new URLSearchParams(searchParams);
      params.delete("store");
      if (next.range === 30) params.delete("range");
      else params.set("range", String(next.range));
      const query = params.toString();
      // Another store is another address (the sidebar follows it).
      const path =
        next.storeId && next.storeId !== storeId ? `/stores/${encodeURIComponent(next.storeId)}/insights/reports` : pathname;
      router.replace(query ? `${path}?${query}` : path, { scroll: false });
    });
  };

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          stores.length > 0 && (
            <>
            <Select value={view.storeId ?? ""} onValueChange={(id) => go({ storeId: id, range: view.range })}>
              <SelectTrigger className={cn(PILL_SELECT, "min-[721px]:w-[200px]")} aria-label={t("store")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {stores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={String(view.range)}
              onValueChange={(r) => go({ storeId: view.storeId, range: Number(r) as ReportRange })}
            >
              <SelectTrigger className={cn(PILL_SELECT, "min-[721px]:w-[150px]")} aria-label={t("period")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_RANGES.map((r) => (
                  <SelectItem key={r} value={String(r)}>
                    {t("days", { count: r })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            </>
          )
        }
      />
      <div aria-busy={pending} className={cn("transition-opacity duration-200", pending && "pointer-events-none opacity-60")}>
        {children}
      </div>
    </PageContainer>
  );
}

// recharts loads as its own chunk; each chart's sized box holds the space meanwhile.
const FunnelBars = dynamic(() => import("./reports-charts.client").then((m) => m.FunnelBars));
const SourcesDonut = dynamic(() => import("./reports-charts.client").then((m) => m.SourcesDonut));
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

const SOURCE_COLORS: Record<SourceRow["source"], string> = {
  store: "var(--primary)",
  souq: "var(--chart-2)",
  otherStores: "var(--chart-3)",
  marketplace: "var(--accent)",
  manual: "var(--chart-1)",
};

/** Revenue share per sales source as a donut, with a legend list beside it. */
export function SourcesChart({ rows, unit }: { rows: SourceRow[]; unit: string }) {
  const t = useTranslations("reports.sources");
  const tFrom = useTranslations("orders.cameFrom");
  const locale = useLocale();
  const data = rows.filter((r) => r.revenuePiastres > 0);
  const money = (piastres: number) => formatNumber(piastres / 100, locale, { maximumFractionDigits: 0 });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative size-[170px] shrink-0">
        {data.length > 0 ? (
          <SourcesDonut
            data={data}
            colors={SOURCE_COLORS}
            tooltip={(row) => (
              <ChartTooltip>
                <div>{t(row.source)}</div>
                <b className="font-montserrat">{money(row.revenuePiastres)}</b> {unit} · {pct(row.share, locale)}
              </ChartTooltip>
            )}
          />
        ) : (
          <div className="size-full rounded-full border-[18px] border-muted" aria-hidden />
        )}
      </div>
      <ul className="flex w-full flex-col gap-2.5 text-[13px]">
        {rows.map((r) => (
          <li key={r.source} className="flex flex-wrap items-center gap-2.5">
            <i className="size-2.5 shrink-0 rounded-full" style={{ background: SOURCE_COLORS[r.source] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{t(r.source)}</span>
            <span className="text-end text-xs text-muted-foreground tabular-nums">
              <b className="font-montserrat text-sm text-foreground">{money(r.revenuePiastres)}</b> {unit}
              <span className="block">
                {t("orders", { count: r.orders })} · {pct(r.share, locale)}
              </span>
            </span>
            {r.cameFrom && (
              <ul className="flex w-full flex-col gap-1 ps-5 text-xs text-muted-foreground tabular-nums">
                {r.cameFrom.map((c) => (
                  <li key={c.from} className="flex items-center justify-between gap-2.5">
                    <span className="min-w-0 truncate">{tFrom(c.from)}</span>
                    <span className="shrink-0">
                      {money(c.revenuePiastres)} {unit} · {t("orders", { count: c.orders })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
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
