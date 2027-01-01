"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { labelledIndexes } from "./chart.lib";

/** Up to two, in this order: told apart by colour-blind eyes too, 3:1 on the card in both themes. */
const COLORS = ["bg-(--s-series-1)", "bg-(--s-series-2)"] as const;

export type ChartSeries = { label: string; /** The whole period, ready to show. */ total: string };
export type ChartColumn = {
  key: string;
  /** Under the axis. */
  short: string;
  /** In the tooltip and the table. */
  name: string;
  /** One per series, with its text. */
  values: { value: number; /** What was asked for, drawn as a line across the bar. `text` says it too. */ target?: number | null; text: string }[];
};

/**
 * One or two series of bars over time, the oldest at the line's start, so Arabic reads right to left.
 * The same numbers are in the table under it. The arrow keys walk through the columns.
 */
export function BarChart({ label, periodLabel, series, columns, steps, empty, targetLabel, lastUnderBars = false }: { label: string; periodLabel: string; series: ChartSeries[]; columns: ChartColumn[]; steps: { value: number; text: string }[]; empty: string; /** What the lines across the bars are. */ targetLabel?: string; /** For few columns: the newest name stands under its bars too, as long as the column has room for it. */ lastUnderBars?: boolean }) {
  const t = useTranslations("chart");
  const [active, setActive] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const showing = active !== null;
  // A finger lifts and the value stays: it closes with a tap elsewhere.
  useEffect(() => {
    if (!showing) return;
    const close = (event: PointerEvent) => !plot.current?.contains(event.target as Node) && setActive(null);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [showing]);
  const highest = steps.at(-1)!.value;
  // A phone has room for half of the names.
  const [named, namedOnPhone] = [6, 3].map((most) => new Set(labelledIndexes(columns.length, most))) as [Set<number>, Set<number>];
  const shown = active === null ? undefined : columns[active];

  if (columns.every(({ values }) => values.every(({ value, target }) => value === 0 && !target))) {
    return <p className="grid h-[220px] place-items-center rounded-(--s-r-field) bg-(--s-tint) px-4 text-center text-[13px] text-pretty text-(--s-subtle)">{empty}</p>;
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") return setActive(null);
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const later = (event.key === "ArrowRight") === (getComputedStyle(event.currentTarget).direction === "ltr");
    setActive((now) => Math.min(columns.length - 1, Math.max(0, now === null ? columns.length - 1 : now + (later ? 1 : -1))));
  }

  return (
    <figure className="m-0 flex flex-col gap-3">
      {(series.length > 1 || targetLabel) && (
        <figcaption className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-(--s-muted)">
          {series.map(({ label: name, total }, index) => (
            <span key={name} className="inline-flex items-center gap-2">
              <i aria-hidden className={cn("size-2.5 rounded-[3px]", COLORS[index])} />
              {name}
              <b className="font-bold text-(--s-ink)">{total}</b>
            </span>
          ))}
          {targetLabel && (
            <span className="inline-flex items-center gap-2">
              <i aria-hidden className="h-0.5 w-3.5 bg-(--s-ink)" />
              {targetLabel}
            </span>
          )}
        </figcaption>
      )}
      <div className="flex gap-2 pt-2 text-[11px] text-(--s-subtle)">
        <div aria-hidden className="grid h-[190px] shrink-0">
          {steps.map(({ value, text }) => (
            <span key={value} className="col-start-1 row-start-1 h-0 self-end text-end leading-none whitespace-nowrap" style={{ marginBottom: `${(value / highest) * 190}px` }}>
              <span className="relative -top-[5px] block">{text}</span>
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            ref={plot}
            role="group"
            tabIndex={0}
            aria-label={`${label}. ${t("keys")}`}
            onKeyDown={onKeyDown}
            onFocus={(event) => event.currentTarget.matches(":focus-visible") && setActive(columns.length - 1)}
            onBlur={() => setActive(null)}
            onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
            className="relative flex h-[190px] rounded-sm"
          >
            {steps.map(({ value }) => (
              <i key={value} aria-hidden className={cn("absolute inset-x-0 h-px", value === 0 ? "bg-(--s-field-strong)" : "bg-(--s-line)")} style={{ bottom: `${(value / highest) * 100}%` }} />
            ))}
            {columns.map((column, index) => (
              <div
                key={column.key}
                aria-hidden
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                className={cn("relative flex min-w-0 flex-1 items-end justify-center gap-0.5 px-px", active === index && "bg-(--s-hover)")}
              >
                {column.values.map(({ value, target }, which) => (
                  <span key={which} className="relative flex h-full w-full max-w-6 items-end">
                    <i className={cn("block w-full rounded-t-[4px]", COLORS[which])} style={{ height: value ? `max(2px, ${(value / highest) * 100}%)` : 0 }} />
                    {/* A ring of the card's colour keeps the line readable on a bar. */}
                    {!!target && <i className="absolute inset-x-0 h-0.5 bg-(--s-ink) ring-1 ring-(--s-surface)" style={{ bottom: `calc(${(target / highest) * 100}% - 1px)` }} />}
                  </span>
                ))}
              </div>
            ))}
            {shown && active !== null && (
              <div
                className="pointer-events-none absolute top-0 z-10 flex w-max max-w-[190px] flex-col gap-1 rounded-[10px] border border-(--s-line) bg-(--s-surface) px-3 py-2 text-xs text-(--s-muted) shadow-(--s-shadow-menu)"
                // Beside the column, on the side with more room.
                style={active < columns.length / 2 ? { insetInlineStart: `${((active + 1) / columns.length) * 100}%` } : { insetInlineEnd: `${((columns.length - active) / columns.length) * 100}%` }}
              >
                <span>{shown.name}</span>
                {series.map(({ label: name }, index) => (
                  <span key={name} className="flex items-center gap-2">
                    {series.length > 1 && <i aria-hidden className={cn("size-2 shrink-0 rounded-[2px]", COLORS[index])} />}
                    <b className="text-[13px] font-bold whitespace-nowrap text-(--s-ink)">{shown.values[index]!.text}</b>
                    {series.length > 1 && name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div aria-hidden className="mt-2 flex h-4">
            {columns.map((column, index) => (
              <span key={column.key} className="relative min-w-0 flex-1">
                {(named.has(index) || namedOnPhone.has(index)) && (
                  <span
                    className={cn(
                      "absolute whitespace-nowrap",
                      // The newest name ends with its column, so it never leaves the card.
                      index === columns.length - 1 ? cn("end-0", lastUnderBars && "min-w-full text-center") : "start-1/2 -translate-x-1/2 rtl:translate-x-1/2",
                      !namedOnPhone.has(index) && "max-[600px]:hidden",
                      !named.has(index) && "min-[601px]:hidden",
                    )}
                  >
                    {column.short}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {shown && `${shown.name}: ${series.map(({ label: name }, index) => `${name} ${shown.values[index]!.text}`).join(t("and"))}`}
      </p>
      <details className="text-[13px]">
        <summary className="w-fit cursor-pointer py-1 font-semibold text-(--s-link) max-[600px]:py-2.5">{t("table")}</summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-(--s-r-field) border border-(--s-line)">
          <table className="w-full border-collapse">
            <caption className="sr-only">{label}</caption>
            <thead className="sticky top-0 bg-(--s-surface-2) text-xs text-(--s-subtle)">
              <tr>
                <th scope="col" className="px-3 py-2 text-start font-semibold">
                  {periodLabel}
                </th>
                {series.map(({ label: name }) => (
                  <th key={name} scope="col" className="px-3 py-2 text-end font-semibold">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {columns.toReversed().map((column) => (
                <tr key={column.key} className="border-t border-(--s-line-soft) text-(--s-text)">
                  <th scope="row" className="px-3 py-2 text-start font-normal">
                    {column.name}
                  </th>
                  {column.values.map(({ text }, index) => (
                    <td key={index} className="px-3 py-2 text-end tabular-nums">
                      {text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
