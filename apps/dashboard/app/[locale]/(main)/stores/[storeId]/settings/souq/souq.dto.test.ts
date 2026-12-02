import { describe, expect, it } from "vitest";
import { parseSouqSettingsQuery, souqListingInputSchema } from "./souq.dto";

const ID = "33333333-3333-4333-8333-333333333333";

describe("souqListingInputSchema", () => {
  it("takes named products or every match of a search", () => {
    expect(souqListingInputSchema.safeParse({ listed: false, productIds: [ID] }).success).toBe(true);
    expect(souqListingInputSchema.safeParse({ listed: true, all: true, q: "shoe" }).success).toBe(true);
    expect(souqListingInputSchema.safeParse({ listed: true, all: true }).success).toBe(true);
  });

  it("refuses ids that aren't uuids, empty or oversized lists, and extra fields", () => {
    expect(souqListingInputSchema.safeParse({ listed: false, productIds: ["1; drop"] }).success).toBe(false);
    expect(souqListingInputSchema.safeParse({ listed: false, productIds: [] }).success).toBe(false);
    expect(souqListingInputSchema.safeParse({ listed: false, productIds: Array(201).fill(ID) }).success).toBe(false);
    expect(souqListingInputSchema.safeParse({ listed: false, productIds: [ID], sellerId: ID }).success).toBe(false);
    expect(souqListingInputSchema.safeParse({ listed: false, all: false }).success).toBe(false);
    expect(souqListingInputSchema.safeParse({ listed: "no", productIds: [ID] }).success).toBe(false);
  });
});

describe("parseSouqSettingsQuery", () => {
  it("cleans the search and page", () => {
    expect(parseSouqSettingsQuery({})).toEqual({ q: null, page: 1 });
    expect(parseSouqSettingsQuery({ q: "  bag ", page: "3" })).toEqual({ q: "bag", page: 3 });
    expect(parseSouqSettingsQuery({ q: ["a", "b"], page: "-2" })).toEqual({ q: "a", page: 1 });
    expect(parseSouqSettingsQuery({ q: "x".repeat(300), page: "abc" }).q).toHaveLength(100);
  });
});
