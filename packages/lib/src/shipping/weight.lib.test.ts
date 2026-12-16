import { describe, expect, it } from "vitest";
import { weightToGrams } from "./weight.lib";

describe("weightToGrams", () => {
  it("converts each unit to integer grams", () => {
    expect(weightToGrams(2, "kg")).toBe(2000);
    expect(weightToGrams(500, "g")).toBe(500);
    expect(weightToGrams(1, "lb")).toBe(454);
    expect(weightToGrams(16, "oz")).toBe(454);
  });

  it("reads strings and defaults to kg", () => {
    expect(weightToGrams("1.5", undefined)).toBe(1500);
    expect(weightToGrams(1, "KG")).toBe(1000);
  });

  it("returns null for missing, zero, negative or non-numbers", () => {
    expect(weightToGrams(0, "kg")).toBeNull();
    expect(weightToGrams(null, "kg")).toBeNull();
    expect(weightToGrams(undefined, "kg")).toBeNull();
    expect(weightToGrams(-1, "kg")).toBeNull();
    expect(weightToGrams("abc", "kg")).toBeNull();
    expect(weightToGrams("", "kg")).toBeNull();
  });
});
