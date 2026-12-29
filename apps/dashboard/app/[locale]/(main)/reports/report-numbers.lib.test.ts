import { describe, expect, it } from "vitest";
import ar from "../../../../messages/ar.json";
import en from "../../../../messages/en.json";
import { channelOf, channelRows, type ChannelRawRow } from "./report-channels.lib";
import { parseProductSort, parseProductView, parseReportPage } from "./report-products.lib";
import { profitBreakdown } from "./report-profit.lib";
import { EMPTY_SALES, metricSeries, needsSales, parseMetric, REPORT_METRICS, type DailySales } from "./report-series.lib";

const NO_TAG = { manual: false, cameFrom: null, source: null, medium: null, referrerHost: null, clickIds: [] };
const channel = (over: Partial<ChannelRawRow>) => channelOf({ ...NO_TAG, ...over }).channel;

describe("sales channels", () => {
  it("names where an order came from", () => {
    expect(channel({})).toBe("direct");
    expect(channel({ manual: true, source: "google" })).toBe("manual");
    expect(channel({ source: "tallaby_souq" })).toBe("souq");
    expect(channel({ source: "Instagram", medium: "social" })).toBe("social");
    expect(channel({ referrerHost: "l.facebook.com" })).toBe("social");
    expect(channel({ referrerHost: "www.google.com" })).toBe("search");
    expect(channel({ referrerHost: "duckduckgo.com" })).toBe("search");
    expect(channel({ source: "newsletter", medium: "email" })).toBe("email");
    expect(channel({ referrerHost: "blog.example.com" })).toBe("otherSites");
  });

  it("counts ads by a paid tag or an ad-only click id, never by fbclid alone", () => {
    expect(channel({ source: "facebook", medium: "paid" })).toBe("ads");
    expect(channel({ source: "facebook", medium: "paid_social" })).toBe("ads");
    expect(channel({ source: "google", medium: "cpc" })).toBe("ads");
    expect(channel({ clickIds: ["gclid"] })).toBe("ads");
    expect(channel({ clickIds: ["ttclid"] })).toBe("ads");
    expect(channel({ clickIds: ["fbclid"] })).toBe("social");
  });

  it("adds up to the whole, biggest first, with names under each channel", () => {
    const rows = channelRows([
      { ...NO_TAG, orders: 1, revenuePiastres: 1000 },
      { ...NO_TAG, source: "instagram", orders: 2, revenuePiastres: 5000 },
      { ...NO_TAG, source: "ig", referrerHost: "l.instagram.com", orders: 1, revenuePiastres: 1000 },
      { ...NO_TAG, manual: true, cameFrom: "phone", orders: 1, revenuePiastres: 2000 },
      { ...NO_TAG, manual: true, cameFrom: "bogus", orders: 1, revenuePiastres: 1000 },
    ]);
    expect(rows.map((r) => [r.channel, r.orders, r.revenuePiastres, r.share])).toEqual([
      ["social", 3, 6000, 0.6],
      ["manual", 2, 3000, 0.3],
      ["direct", 1, 1000, 0.1],
    ]);
    expect(rows[0]!.details).toEqual([{ kind: "platform", label: "instagram", orders: 3, revenuePiastres: 6000, share: 0.6 }]);
    expect(rows[1]!.details).toEqual([{ kind: "cameFrom", label: "phone", orders: 1, revenuePiastres: 2000, share: 0.2 }]);
    expect(channelRows([])).toEqual([]);
  });
});

describe("daily numbers", () => {
  const sales: DailySales = {
    days: [{ day: "2026-12-02", revenuePiastres: 30_000, orders: 3, webOrders: 2, units: 4 }],
    previousDays: [{ day: "2026-11-30", revenuePiastres: 10_000, orders: 1, webOrders: 1, units: 1 }],
    totals: { revenuePiastres: 30_000, orders: 3, webOrders: 2, units: 4 },
    previousTotals: { revenuePiastres: 10_000, orders: 1, webOrders: 1, units: 1 },
  };
  const period = { start: "2026-12-01", days: 2 };

  it("puts each day beside the same day of the period before, with 0 for a day with no sale", () => {
    expect(metricSeries("sales", period, sales, null)).toEqual({
      points: [
        { day: "2026-12-01", value: 0, previousDay: "2026-11-29", previous: 0 },
        { day: "2026-12-02", value: 300, previousDay: "2026-11-30", previous: 100 },
      ],
      total: 300,
      previousTotal: 100,
    });
  });

  it("leaves a gap where there is nothing to divide by", () => {
    expect(metricSeries("aov", period, sales, null).points.map((p) => p.value)).toEqual([null, 100]);
    expect(metricSeries("aov", period, EMPTY_SALES, null).total).toBeNull();
  });

  it("converts visits into website orders only: a manual order had no visit", () => {
    const totals = { visits: 20, views: 40, visitors: 10 };
    const traffic = { days: [{ day: "2026-12-02", ...totals }], previousDays: [], totals, previousTotals: { visits: 0, views: 0, visitors: 0 } };
    const series = metricSeries("conversion", period, sales, traffic);
    expect(series.total).toBe(0.1);
    expect(series.previousTotal).toBeNull();
  });

  it("opens only a number the seller may see", () => {
    const locked = REPORT_METRICS.filter((m) => !needsSales(m));
    expect(locked).toEqual(["visits", "views", "visitors"]);
    expect(parseMetric("sales", locked)).toBe("visits");
    expect(parseMetric("conversion", locked)).toBe("visits");
    expect(parseMetric("orders", REPORT_METRICS)).toBe("orders");
    expect(parseMetric("__proto__", REPORT_METRICS)).toBe("sales");
  });
});

describe("net profit", () => {
  const net = { profit: 70.1, counted: 2, missingProducts: 1, costs: 29.9, uncostedSales: 50 };

  it("adds up line by line", () => {
    const p = profitBreakdown(net, 2_010);
    expect(p).toMatchObject({ sales: 15_000, uncosted: 5_000, costs: 2_990, expenses: 2_010, net: 5_000, known: true });
    expect(p.sales - p.uncosted - p.costs - p.expenses).toBe(p.net);
  });

  it("has no figure when nothing sold has a cost, but shows a loss with expenses and no sales", () => {
    expect(profitBreakdown({ ...net, counted: 0, profit: 0, costs: 0 }, 100).known).toBe(false);
    expect(profitBreakdown({ profit: 0, counted: 0, missingProducts: 0, costs: 0, uncostedSales: 0 }, 100)).toMatchObject({ net: -100, known: true });
  });
});

it("reads the product list's address safely", () => {
  expect([parseProductView("weakest"), parseProductView("x"), parseProductSort(["units"]), parseProductSort(undefined)]).toEqual(["weakest", "best", "units", "sales"]);
  expect(["2", "0", "-1", "1.5", "abc", "99999", undefined].map(parseReportPage)).toEqual([2, 1, 1, 1, 1, 1, 1]);
});

it("has every report string in both languages", () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((s) => `${k}.${s}`) : [k]));
  expect(keys(ar.reports).sort()).toEqual(keys(en.reports).sort());
});
