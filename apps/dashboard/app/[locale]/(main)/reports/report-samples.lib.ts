import type { ChannelRawRow } from "./report-channels.lib";
import type { SalesNumbers } from "./report-series.lib";
import type { ProductCounts, ProductsReport } from "./reports.server";

/**
 * Example numbers for the reports behind the plan pop-up (ROADMAP.md F-204): the store's own are
 * never read or sent on a plan without them. The pop-up says they are examples. Money is piastres.
 */

const PRODUCTS = [
  { units: 48, orders: 41, revenuePiastres: 1_920_000 },
  { units: 36, orders: 30, revenuePiastres: 1_260_000 },
  { units: 25, orders: 22, revenuePiastres: 750_000 },
  { units: 14, orders: 13, revenuePiastres: 350_000 },
  { units: 7, orders: 7, revenuePiastres: 140_000 },
];

export function sampleProducts(title: (n: number) => string): { report: ProductsReport; counts: ProductCounts; totals: SalesNumbers } {
  const rows = PRODUCTS.map((numbers, i) => ({ ...numbers, productId: `example-${i + 1}`, title: title(i + 1), image: null, deleted: false }));
  const sum = (key: "units" | "orders" | "revenuePiastres") => PRODUCTS.reduce((total, p) => total + p[key], 0);
  return {
    report: { rows, total: rows.length },
    counts: { sold: rows.length, unsold: 3 },
    totals: { units: sum("units"), orders: sum("orders"), webOrders: sum("orders"), revenuePiastres: sum("revenuePiastres") },
  };
}

const visit = { manual: false, cameFrom: null, source: null, medium: null, referrerHost: null, clickIds: [] };

export const SAMPLE_CHANNELS: ChannelRawRow[] = [
  { ...visit, source: "facebook", orders: 38, revenuePiastres: 1_520_000 },
  { ...visit, source: "instagram", orders: 24, revenuePiastres: 960_000 },
  { ...visit, source: "google", medium: "cpc", orders: 21, revenuePiastres: 840_000 },
  { ...visit, orders: 18, revenuePiastres: 700_000 },
  { ...visit, manual: true, cameFrom: "phone", orders: 12, revenuePiastres: 400_000 },
];
