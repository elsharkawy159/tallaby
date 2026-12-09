import { describe, expect, it } from "vitest";
import { toDecimalText } from "./decimal-text.lib";

describe("toDecimalText", () => {
  it("reads the Arabic keypad's decimal separator as a point", () => {
    expect(toDecimalText("١٤٩٫٥٠")).toBe("149.50");
    expect(toDecimalText("149٫50")).toBe("149.50");
  });

  it("keeps a plain point and drops anything else", () => {
    expect(toDecimalText("149.5")).toBe("149.5");
    expect(toDecimalText("EGP 1,500")).toBe("1500");
    expect(toDecimalText("١٬٥٠٠")).toBe("1500");
  });
});
