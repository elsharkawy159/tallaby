import { describe, expect, it } from "vitest";
import { stageColor } from "./theme-stage.lib";

describe("stageColor", () => {
  it("takes the theme's strongest deep colour, never a light accent", () => {
    expect(stageColor(["#ffffff", "#2244dd", "#ffc800", "#111111"])).toContain("#2244dd 30%");
  });
  it("stays plain dark without a usable colour", () => {
    expect(stageColor([])).toBe("#0b1013");
    expect(stageColor(["#ffc800", "red; background: url(x)"])).toBe("#0b1013");
  });
});
