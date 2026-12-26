import { describe, expect, it } from "vitest";
import {
  aiFeatureLabel,
  aiUsageRangeStart,
  buildMarginRows,
  formatMargin,
  isUnderpriced,
  marginRatio,
  neededPoints,
  pointsRevenueMicro,
  averageCostMicro,
  backupIsAnswering,
  errorRate,
  formatAiCost,
  formatMicroUsd,
  formatTokens,
  toNumber,
} from "./ai-usage.lib";

describe("ai usage lib", () => {
  it("starts each range the right number of days back", () => {
    const now = new Date("2026-10-28T12:00:00Z");
    expect(aiUsageRangeStart("7d", now)?.toISOString()).toBe("2026-10-21T12:00:00.000Z");
    expect(aiUsageRangeStart("all", now)).toBeNull();
  });

  it("formats micro-USD without hiding small costs", () => {
    expect(formatMicroUsd(0)).toBe("$0.00");
    expect(formatMicroUsd(1_800)).toBe("$0.0018");
    expect(formatMicroUsd(12_345_678)).toBe("$12.35");
  });

  it("adds the estimated EGP to a cost when there is a rate", () => {
    expect(formatAiCost(500_000, 50)).toBe("$0.5000 (~25 EGP)");
    expect(formatAiCost(12_345_678, 50)).toBe("$12.35 (~617 EGP)");
    expect(formatAiCost(1_800, 50)).toBe("$0.0018 (~0.09 EGP)");
  });

  it("shows USD only with no rate or no cost", () => {
    expect(formatAiCost(1_800, null)).toBe("$0.0018");
    expect(formatAiCost(0, 50)).toBe("$0.00");
  });

  it("averages cost over the calls, with nothing to show for no calls", () => {
    expect(averageCostMicro(3_000, 2)).toBe(1_500);
    expect(averageCostMicro(1_000, 3)).toBe(333);
    expect(averageCostMicro(0, 0)).toBeNull();
  });

  it("shortens large token counts", () => {
    expect(formatTokens(950)).toBe("950");
    expect(formatTokens(12_400)).toBe("12k");
    expect(formatTokens(2_350_000)).toBe("2.4M");
  });

  it("counts only errors in the error rate", () => {
    expect(errorRate(0, 0)).toBe("—");
    expect(errorRate(9, 1)).toBe("10.0%");
  });

  it("labels known features and keeps unknown keys", () => {
    expect(aiFeatureLabel("product_autofill")).toBe("Product autofill");
    expect(aiFeatureLabel("new_thing")).toBe("new_thing");
    expect(aiFeatureLabel("store_builder_site_copy")).toBe("Store builder: site copy");
  });

  it("reads numeric strings from sums", () => {
    expect(toNumber("1200")).toBe(1200);
    expect(toNumber(null)).toBe(0);
    expect(toNumber("x")).toBe(0);
  });

  it("has no margin with zero cost, and no needed points with no calls", () => {
    expect(marginRatio(50_000, 0)).toBeNull();
    expect(formatMargin(null)).toBe("—");
    expect(formatMargin(marginRatio(30_000, 10_000))).toBe("3.0x");
    expect(neededPoints(null)).toBeNull();
    expect(neededPoints(0)).toBe(1);
    expect(neededPoints(3_001)).toBe(2);
    expect(pointsRevenueMicro(3)).toBe(30_000);
  });

  it("flags a feature only when the rule needs more points than it charges", () => {
    expect(isUnderpriced(3, 2)).toBe(true);
    expect(isUnderpriced(2, 2)).toBe(false);
    expect(isUnderpriced(null, 2)).toBe(false);
  });

  it("joins usage and ledger by feature, keeping features on one side only", () => {
    const rows = buildMarginRows(
      [
        { feature: "site_edit_smart", calls: 4, p50: 10_000, p90: 34_500, max: 40_000, costMicroUsd: 100_000 },
        { feature: "idle", calls: 0, p50: null, p90: null, max: null, costMicroUsd: 0 },
      ],
      [
        { feature: "site_edit_smart", monthlyPoints: 0, purchasedPoints: 48 },
        { feature: "ledger_only", monthlyPoints: 2, purchasedPoints: 3 },
      ]
    );
    const smart = rows.find((row) => row.feature === "site_edit_smart")!;
    expect(smart).toMatchObject({ netPoints: 48, monthlyPoints: 0, purchasedPoints: 48, revenueMicroUsd: 480_000, price: 12, needed: 12, underpriced: false });
    expect(smart.margin).toBeCloseTo(4.8);
    const ledgerOnly = rows.find((row) => row.feature === "ledger_only")!;
    expect(ledgerOnly).toMatchObject({ calls: 0, margin: null, needed: null, underpriced: false, netPoints: 5, monthlyPoints: 2, revenueMicroUsd: 30_000 });
    expect(rows.find((row) => row.feature === "idle")!.margin).toBeNull();
    expect(rows[0]!.feature).toBe("site_edit_smart");
  });

  it("counts only bought points as revenue: monthly allowance points show apart and earn nothing (F-142 W6)", () => {
    const [row] = buildMarginRows(
      [{ feature: "edit_with_ai", calls: 10, p50: 1_000, p90: 2_000, max: 3_000, costMicroUsd: 20_000 }],
      [
        { feature: "edit_with_ai", monthlyPoints: 8, purchasedPoints: 1 },
        { feature: "edit_with_ai", monthlyPoints: -1, purchasedPoints: 1 },
      ]
    );
    expect(row).toMatchObject({ netPoints: 9, monthlyPoints: 7, purchasedPoints: 2, revenueMicroUsd: 20_000 });
    expect(row!.margin).toBeCloseTo(1);
    // Only monthly points: no revenue, a paid margin of 0.
    const [free] = buildMarginRows([{ feature: "f", calls: 1, p50: 1, p90: 1, max: 1, costMicroUsd: 5_000 }], [{ feature: "f", monthlyPoints: 4, purchasedPoints: 0 }]);
    expect(free).toMatchObject({ netPoints: 4, revenueMicroUsd: 0, margin: 0 });
  });
});

describe("backupIsAnswering", () => {
  const changed = "2026-12-26T10:00:00.000Z";

  it("is false while the chosen AI answers", () => {
    expect(backupIsAnswering("claude_sonnet", true, "2026-12-26T11:00:00.000Z", changed)).toBe(false);
    expect(backupIsAnswering("gemini", false, "2026-12-26T11:00:00.000Z", null)).toBe(false);
  });

  it("waits for a change to settle, then says so", () => {
    expect(backupIsAnswering("claude_haiku", false, "2026-12-26T09:00:00.000Z", changed)).toBe(false);
    expect(backupIsAnswering("claude_haiku", false, "2026-12-26T10:01:00.000Z", changed)).toBe(false);
    expect(backupIsAnswering("claude_haiku", false, "2026-12-26T10:05:00.000Z", changed)).toBe(true);
    expect(backupIsAnswering("gemini", true, "2026-12-26T10:05:00.000Z", null)).toBe(true);
  });
});
