import { describe, expect, it } from "vitest";
import { IMPORT_MAX_BYTES } from "@workspace/store-sections/code-import-types";
import { IMPORT_MAX_PRODUCTS, importHtmlInputSchema, isImportTooLarge, saveBlockInputSchema } from "./code-blocks.dto";

const UUID = "3f2b8c1e-4a5d-4e6f-9a7b-1c2d3e4f5a6b";
const ok = (over: Record<string, unknown>) => importHtmlInputSchema.safeParse({ html: "<p>x</p>", locale: "ar", ...over }).success;

describe("importHtmlInputSchema", () => {
  it("accepts a page, with or without product choices", () => {
    expect(ok({})).toBe(true);
    expect(ok({ locale: "en", useStoreProducts: false, productIds: [UUID], buyProductId: UUID })).toBe(true);
  });
  it("caps the page in UTF-8 bytes", () => {
    expect(ok({ html: "a".repeat(IMPORT_MAX_BYTES) })).toBe(true);
    expect(ok({ html: "a".repeat(IMPORT_MAX_BYTES + 1) })).toBe(false);
    expect(isImportTooLarge("ب".repeat(IMPORT_MAX_BYTES / 2 + 1))).toBe(true);
    expect(isImportTooLarge(42)).toBe(false);
    expect(ok({ html: 42 })).toBe(false);
  });
  it("checks the ids, their number and the language", () => {
    expect(ok({ productIds: ["x"] })).toBe(false);
    expect(ok({ productIds: Array(IMPORT_MAX_PRODUCTS + 1).fill(UUID) })).toBe(false);
    expect(ok({ buyProductId: "1 or 1=1" })).toBe(false);
    expect(ok({ locale: "fr" })).toBe(false);
  });
});

describe("saveBlockInputSchema", () => {
  it("wants a name and a section object", () => {
    expect(saveBlockInputSchema.safeParse({ name: "FAQ", instance: { id: "s" } }).success).toBe(true);
    expect(saveBlockInputSchema.safeParse({ name: "FAQ", instance: [] }).success).toBe(false);
    expect(saveBlockInputSchema.safeParse({ name: "x".repeat(500), instance: {} }).success).toBe(false);
  });
});
