import { describe, expect, it } from "vitest";
import { egpAmountText } from "./format";

describe("egpAmountText", () => {
  it("writes whole pounds in Arabic and English", () => {
    expect(egpAmountText(20_000, "ar")).toBe("200 جنيه");
    expect(egpAmountText(20_000, "en")).toBe("EGP 200");
    expect(egpAmountText(200, "ar")).toBe("2 جنيه");
    expect(egpAmountText(200, "en")).toBe("EGP 2");
  });

  it("keeps piastres and groups thousands", () => {
    expect(egpAmountText(50, "en")).toBe("EGP 0.50");
    expect(egpAmountText(150, "ar")).toBe("1.50 جنيه");
    expect(egpAmountText(149_900, "en")).toBe("EGP 1,499");
  });
});
