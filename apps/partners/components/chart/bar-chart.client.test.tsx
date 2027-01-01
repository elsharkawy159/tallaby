import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { BarChart, type ChartColumn } from "./bar-chart.client";

const month = (key: string, value: number, target?: number | null): ChartColumn => ({ key, short: key, name: key, values: [{ value, target, text: String(value) }] });
const draw = (...columns: ChartColumn[]) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en}>
      <BarChart label="Months" periodLabel="Month" series={[{ label: "Done", total: "0" }]} columns={columns} steps={[0, 50].map((value) => ({ value, text: String(value) }))} empty="Nothing to show yet." />
    </NextIntlClientProvider>,
  );

describe("a bar chart without a bar", () => {
  it("still shows the targets of a month in which nothing is done", () => {
    const html = draw(month("Jan", 0, 50));
    expect(html).toContain("<figure");
    expect(html).not.toContain("Nothing to show yet.");
  });

  it("says so when there is no target either", () => {
    for (const target of [undefined, null, 0]) expect(draw(month("Jan", 0, target))).toContain("Nothing to show yet.");
  });
});
