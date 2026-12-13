import { describe, expect, it } from "vitest";
import { AI_CREDIT_COSTS, aiCreditCost, BULK_PRODUCTS_PER_CREDIT, creditsForItems, PDF_PAGES_PER_CREDIT, POINT_COST_CAP_USD, POINT_PRICE_USD, pointsForCost } from "./ai-credit-costs.lib";

describe("AI_CREDIT_COSTS", () => {
  it("has the approved prices", () => {
    expect(AI_CREDIT_COSTS).toEqual({
      product_autofill: 1,
      edit_with_ai: 1,
      editor_agent: 1,
      code_editor_ai: 1,
      seo_write: 1,
      shipping_zones: 1,
      site_translate: 1,
      product_bulk_map: 0,
      store_builder_chat: 0,
      store_builder_intake: 0,
      store_builder_review: 0,
      store_builder_brief: 2,
      store_builder_site_copy: 2,
      store_builder_product: 1,
      store_builder_shipping: 1,
      store_builder_policies: 1,
      agent_products: 3,
      agent_shipping: 1,
      agent_settings: 1,
      agent_design: 1,
      agent_brand: 1,
      agent_pages: 1,
      site_edit_smart: 12,
      storefront_ui_translate: 0,
    });
    expect(BULK_PRODUCTS_PER_CREDIT).toBe(5);
    expect(PDF_PAGES_PER_CREDIT).toBe(2);
  });
});

describe("aiCreditCost", () => {
  it("reads the table", () => {
    expect(aiCreditCost("store_builder_brief")).toBe(2);
    expect(aiCreditCost("agent_products")).toBe(3);
    expect(aiCreditCost("store_builder_review")).toBe(0);
    expect(aiCreditCost("site_edit_smart")).toBe(12);
  });

  it("charges 1 for an unknown feature", () => {
    expect(aiCreditCost("something_new")).toBe(1);
    expect(aiCreditCost("")).toBe(1);
    expect(aiCreditCost("toString")).toBe(1);
    expect(aiCreditCost("__proto__")).toBe(1);
  });
});

describe("creditsForItems", () => {
  it("rounds up per group", () => {
    expect([0, 1, 5, 6, 11].map((n) => creditsForItems(n, 5))).toEqual([0, 1, 1, 2, 3]);
    expect([1, 2, 3].map((n) => creditsForItems(n, 2))).toEqual([1, 1, 2]);
  });

  it("throws on invalid input", () => {
    for (const bad of [Number.NaN, 1.5, -1, Number.POSITIVE_INFINITY]) expect(() => creditsForItems(bad, 5)).toThrow(RangeError);
    for (const bad of [0, -2, 2.5, Number.NaN]) expect(() => creditsForItems(3, bad)).toThrow(RangeError);
  });
});

describe("price rule", () => {
  it("has the margin constants", () => {
    expect(POINT_COST_CAP_USD).toBe(0.003);
    expect(POINT_PRICE_USD).toBe(0.01);
  });

  it("pointsForCost rounds up at 3000 micro-USD a point, minimum 1", () => {
    expect(pointsForCost(0)).toBe(1);
    expect(pointsForCost(2900)).toBe(1);
    expect(pointsForCost(3000)).toBe(1);
    expect(pointsForCost(3001)).toBe(2);
    expect(pointsForCost(34500)).toBe(12);
    expect(pointsForCost(-5)).toBe(1);
    expect(pointsForCost(Number.NaN)).toBe(1);
  });

  it("every price is a non-negative integer", () => {
    for (const value of Object.values(AI_CREDIT_COSTS)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
  });
});
