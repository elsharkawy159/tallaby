import { describe, expect, it } from "vitest";
import en from "../../../../messages/en.json";
import ar from "../../../../messages/ar.json";
import {
  averageOrderPiastres,
  funnelSteps,
  governorateRows,
  normalizePaymentMethod,
  outcomeRates,
  paymentMethodRows,
  rate,
} from "./reports.lib";

describe("rates", () => {
  it("divides safely", () => {
    expect(rate(1, 4)).toBe(0.25);
    expect(rate(3, 0)).toBeNull();
    expect(rate(5, 4)).toBe(1);
  });

  it("splits refusal (of ended orders) from cancellation (of all orders)", () => {
    const r = outcomeRates({ orders: 10, delivered: 6, refused: 2, cancelled: 1 });
    expect(r.refusalRate).toBe(0.25);
    expect(r.deliveryRate).toBe(0.75);
    expect(r.cancelRate).toBe(0.1);
    expect(r.open).toBe(1);
  });

  it("has no rates before anything ended", () => {
    const r = outcomeRates({ orders: 0, delivered: 0, refused: 0, cancelled: 0 });
    expect(r).toEqual({ refusalRate: null, cancelRate: null, deliveryRate: null, open: 0 });
  });
});

describe("governorateRows", () => {
  it("merges spellings of one governorate and puts unknown last", () => {
    const rows = governorateRows(
      [
        { governorate: "Cairo", orders: 2, delivered: 1, refused: 1, cancelled: 0 },
        { governorate: "القاهرة", orders: 3, delivered: 2, refused: 0, cancelled: 1 },
        { governorate: null, orders: 9, delivered: 0, refused: 0, cancelled: 0 },
        { governorate: "Giza", orders: 1, delivered: 1, refused: 0, cancelled: 0 },
      ],
      "en",
      "Unknown",
    );
    expect(rows.map((r) => r.key)).toEqual(["CAIRO", "GIZA", "unknown"]);
    expect(rows[0]).toMatchObject({ orders: 5, delivered: 3, refused: 1, cancelled: 1 });
    expect(rows[0]!.refusalRate).toBe(0.25);
    expect(rows[2]!.label).toBe("Unknown");
  });
});

describe("funnelSteps", () => {
  it("runs views → checkouts → orders → delivered", () => {
    const steps = funnelSteps({ views: 200, abandonedCheckouts: 30, orders: 20, delivered: 10 });
    expect(steps.map((s) => [s.key, s.value])).toEqual([
      ["views", 200],
      ["checkouts", 50],
      ["orders", 20],
      ["delivered", 10],
    ]);
    expect(steps[1]!.fromPrevious).toBe(0.25);
    expect(steps[2]!.fromPrevious).toBe(0.4);
    expect(steps[3]!.fromTop).toBe(0.05);
  });

  it("starts at checkouts without GA4 and caps rates at 100%", () => {
    const steps = funnelSteps({ views: null, abandonedCheckouts: 0, orders: 4, delivered: 9 });
    expect(steps.map((s) => s.key)).toEqual(["checkouts", "orders", "delivered"]);
    expect(steps[2]!.value).toBe(4);
    const capped = funnelSteps({ views: 2, abandonedCheckouts: 5, orders: 5, delivered: 0 });
    expect(capped[1]!.fromPrevious).toBe(1);
  });
});

describe("average order", () => {
  it("averages order value in whole piastres", () => {
    expect(averageOrderPiastres(10_001, 3)).toBe(3334);
    expect(averageOrderPiastres(500, 0)).toBeNull();
  });
});

describe("payment methods", () => {
  it("normalizes the checkout's spellings", () => {
    expect(normalizePaymentMethod("cash")).toBe("cod");
    expect(normalizePaymentMethod("'cash")).toBe("cod");
    expect(normalizePaymentMethod(null)).toBe("cod");
    expect(normalizePaymentMethod(" COD ")).toBe("cod");
    expect(normalizePaymentMethod("wallet")).toBe("wallet");
    expect(normalizePaymentMethod("wallet_vodafone_cash")).toBe("wallet");
    expect(normalizePaymentMethod("vodafone_cash")).toBe("vodafone_cash");
  });

  it("folds rows by method, largest revenue first, with integer shares of revenue", () => {
    const rows = paymentMethodRows([
      { method: "cash", orders: 2, revenuePiastres: 10_000 },
      { method: "'cash", orders: 1, revenuePiastres: 5_000 },
      { method: "instapay", orders: 3, revenuePiastres: 45_000 },
      { method: "wallet_instapay", orders: 1, revenuePiastres: "2500" },
      { method: "card", orders: 0, revenuePiastres: 0 },
    ]);
    expect(rows.map((r) => [r.key, r.orders, r.revenuePiastres])).toEqual([
      ["instapay", 3, 45_000],
      ["cod", 3, 15_000],
      ["wallet", 1, 2_500],
    ]);
    expect(rows[0]!.share).toBeCloseTo(45_000 / 62_500);
    expect(rows.reduce((sum, r) => sum + (r.share ?? 0), 0)).toBeCloseTo(1);
  });

  it("breaks ties by orders, then key, and gives no rows without sales", () => {
    const rows = paymentMethodRows([
      { method: "instapay", orders: 1, revenuePiastres: 100 },
      { method: "bank_transfer", orders: 1, revenuePiastres: 100 },
      { method: "card", orders: 2, revenuePiastres: 100 },
    ]);
    expect(rows.map((r) => r.key)).toEqual(["card", "bank_transfer", "instapay"]);
    expect(paymentMethodRows([])).toEqual([]);
    // Orders with no money still show, with no share.
    expect(paymentMethodRows([{ method: "cod", orders: 1, revenuePiastres: 0 }])).toEqual([{ key: "cod", orders: 1, revenuePiastres: 0, share: null }]);
  });

  it("has every payment-method string in both locales", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((s) => `${k}.${s}`) : [k]));
    expect(keys(ar.reports.paymentMethods).sort()).toEqual(keys(en.reports.paymentMethods).sort());
  });
});
