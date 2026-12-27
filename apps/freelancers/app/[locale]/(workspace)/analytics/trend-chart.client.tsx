"use client";

import dynamic from "next/dynamic";
import type { FreelancerDay } from "@workspace/lib/freelancers/server";

export type Series = { key: Exclude<keyof FreelancerDay, "day">; label: string; /** The whole period's figure, ready to show. */ total: string };

export const SERIES_COLORS = ["var(--s-series-1)", "var(--s-series-2)"] as const;

// recharts loads as its own chunk; the sized box below holds the space meanwhile.
const TrendCanvas = dynamic(() => import("./trend-canvas.client").then((m) => m.TrendCanvas), { ssr: false });

/** One or two daily counts as lines, with a legend when there are two. */
export function TrendChart({ data, series, label, empty }: { data: FreelancerDay[]; series: Series[]; label: string; empty: string }) {
  const nothing = data.every((day) => series.every(({ key }) => day[key] === 0));
  return (
    <figure className="m-0 flex flex-col gap-3">
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-(--s-muted)">
          {series.map(({ key, label: name, total }, index) => (
            <span key={key} className="inline-flex items-center gap-2">
              <i aria-hidden className="h-[3px] w-4 rounded-full" style={{ background: SERIES_COLORS[index] }} />
              {name}
              <b className="font-bold text-(--s-ink)">{total}</b>
            </span>
          ))}
        </figcaption>
      )}
      {nothing ? (
        <p className="grid h-[220px] place-items-center rounded-(--s-r-field) bg-(--s-tint) text-[13px] text-(--s-subtle)">{empty}</p>
      ) : (
        // The y-axis numbers read left to right in Arabic too: inherited RTL would draw them over the first day.
        <div dir="ltr" className="h-[220px]">
          <TrendCanvas data={data} series={series} label={label} />
        </div>
      )}
    </figure>
  );
}
