"use client";

import dynamic from "next/dynamic";
import type { MetricKind, MetricPoint } from "./report-series.lib";

// recharts loads as its own chunk; the sized box holds the space meanwhile.
const TrendChartCanvas = dynamic(() => import("./trend-chart-canvas.client").then((m) => m.TrendChartCanvas));

export type TrendChartProps = {
  points: MetricPoint[];
  kind: MetricKind;
  /** The currency of a money metric. */
  unit?: string;
  currentLabel: string;
  previousLabel: string;
};

/** One number per day, with the period before as a dashed line. RTL puts the newest day on the left. */
export function TrendChart(props: TrendChartProps) {
  return (
    <div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 pb-2 text-xs text-(--s-subtle)">
        <li className="flex items-center gap-1.5">
          <i aria-hidden className="h-0.5 w-4 rounded-full bg-(--s-primary)" />
          {props.currentLabel}
        </li>
        <li className="flex items-center gap-1.5">
          <i aria-hidden className="w-4 border-t-2 border-dashed border-(--s-faint)" />
          {props.previousLabel}
        </li>
      </ul>
      {/* LTR box: in an RTL document the axis's text-anchor flips and its numbers land on the line. */}
      <div dir="ltr" className="h-[260px] w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-(--s-faint) [&_.recharts-surface]:outline-hidden">
        <TrendChartCanvas {...props} />
      </div>
    </div>
  );
}
