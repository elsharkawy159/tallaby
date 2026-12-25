import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { OverviewKpi } from "@/lib/analytics/overview.types";
import { number, percent } from "./format";
import { Panel } from "./panel";

/** Change against the previous period; "New" when there was nothing before. */
export function Delta({ metric }: { metric: OverviewKpi }) {
  if (metric.previous === 0 && metric.current === 0) return <span className="font-semibold text-muted-foreground">—</span>;
  if (metric.previous === 0) return <span className="font-semibold text-success">New</span>;
  const up = metric.changePercent >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-baseline gap-0.5 font-semibold", up ? "text-success" : "text-destructive-foreground")}>
      <Icon className="size-[13px] self-center" strokeWidth={2.25} aria-hidden />
      <span className="sr-only">{up ? "up" : "down"}</span>
      {percent(Math.abs(metric.changePercent))}
    </span>
  );
}

export function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2 || values.every((v) => v === 0)) return null;
  const w = 72;
  const h = 24;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values
    .map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / (max - min || 1)) * (h - 4)).toFixed(1)}`)
    .join(" ");
  return (
    <svg className="hidden h-6 w-full max-w-[72px] min-w-0 shrink sm:block" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <polyline
        points={points}
        fill="none"
        stroke={up ? "var(--success)" : "var(--destructive-foreground)"}
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Number cards in a row. `className` changes the columns (default: 2 on a phone, 4 on a wide screen). */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-3 xl:grid-cols-4", className)}>{children}</div>;
}

/**
 * One number: its label, the value, and optionally the change against the
 * previous period, a sparkline and a short line under it. With `href` the whole
 * card is the link, and links inside `hint` still work on their own.
 */
export function StatCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  delta,
  spark,
  href,
}: {
  label: string;
  /** A number is written with `number()`; pass text for anything else. */
  value: number | string;
  unit?: string;
  hint?: ReactNode;
  icon?: LucideIcon;
  delta?: OverviewKpi;
  spark?: number[];
  href?: string;
}) {
  return (
    <Panel className={cn("relative h-full gap-1 px-4 py-3.5", href && "transition-colors hover:border-primary/40")}>
      <div className="flex items-start justify-between gap-2 text-[12.5px] font-medium text-muted-foreground">
        {href ? (
          <Link
            href={href}
            className="min-w-0 rounded-sm outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
          >
            {label}
          </Link>
        ) : (
          <span className="min-w-0">{label}</span>
        )}
        {Icon && <Icon className="size-4 shrink-0 text-faint" strokeWidth={1.75} aria-hidden />}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className={cn("text-[20px] font-bold tracking-tight tabular-nums sm:text-[22px]", spark ? "shrink-0" : "min-w-0")}>
          {typeof value === "number" ? number(value) : value}
          {unit && <small className="ml-1 text-[12px] font-semibold text-muted-foreground">{unit}</small>}
        </div>
        {spark && <Sparkline values={spark} up={(delta?.changePercent ?? 0) >= 0} />}
      </div>
      {delta && (
        <div className="text-xs text-muted-foreground tabular-nums">
          <Delta metric={delta} /> vs {number(delta.previous)}
        </div>
      )}
      {hint && (
        <div className="text-xs text-muted-foreground tabular-nums [&_a]:relative [&_a]:z-10 [&_a:hover]:text-foreground [&_a:hover]:underline [&_b]:font-semibold [&_b]:text-foreground">
          {hint}
        </div>
      )}
    </Panel>
  );
}
