import { describe, expect, it } from "vitest";
import { weightInputToGrams } from "./set-weight.lib";

describe("weightInputToGrams (F-150f)", () => {
  it("reads kg and g as whole grams", () => {
    expect(weightInputToGrams("1.5", "kg")).toBe(1500);
    expect(weightInputToGrams("250", "g")).toBe(250);
    expect(weightInputToGrams("0.0004", "kg")).toBe(1);
  });

  it("refuses empty, zero and too heavy", () => {
    expect(weightInputToGrams("", "kg")).toBeNull();
    expect(weightInputToGrams("0", "g")).toBeNull();
    expect(weightInputToGrams(".", "kg")).toBeNull();
    expect(weightInputToGrams("1001", "kg")).toBeNull();
    expect(weightInputToGrams("1000", "kg")).toBe(1_000_000);
  });
});
