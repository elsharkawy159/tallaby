import { describe, expect, it } from "vitest";
import { isNotHeroDesign } from "./hero-banners-store";

describe("isNotHeroDesign", () => {
  it("is false for hero designs and unknown ids, true for other categories", () => {
    expect(isNotHeroDesign("hero-carousel")).toBe(false);
    expect(isNotHeroDesign("no-such-design")).toBe(false);
    expect(isNotHeroDesign("team-branches")).toBe(true);
  });
});
