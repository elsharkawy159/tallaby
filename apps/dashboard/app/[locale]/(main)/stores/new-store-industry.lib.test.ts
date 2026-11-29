import { describe, expect, it } from "vitest";
import { nichesOfIndustry } from "@workspace/store-sections/niches";
import { STORE_INDUSTRIES } from "@/lib/stores/industries.lib";
import { newStoreIndustry } from "./new-store-industry.lib";

describe("newStoreIndustry", () => {
  it("keeps a known industry with a niche of that industry", () => {
    const result = newStoreIndustry({ industry: "fashion", niche: "tshirts" });
    expect(result).toEqual({ ok: true, industry: STORE_INDUSTRIES.find((i) => i.id === "fashion"), niche: "tshirts" });
  });

  it("requires a known industry", () => {
    for (const industry of [undefined, null, "", "other", "no-such-industry", 7, { id: "fashion" }]) {
      expect(newStoreIndustry({ industry, niche: "tshirts" })).toEqual({ ok: false, error: "industryRequired" });
    }
  });

  it("requires a niche of the chosen industry", () => {
    for (const niche of [undefined, null, "", "other", "no-such-niche", { id: "tshirts" }]) {
      expect(newStoreIndustry({ industry: "fashion", niche })).toEqual({ ok: false, error: "nicheRequired" });
    }
    expect(newStoreIndustry({ industry: "electronics", niche: "tshirts" })).toEqual({ ok: false, error: "nicheRequired" });
  });

  it("can be satisfied for every industry the dialog offers", () => {
    for (const industry of STORE_INDUSTRIES) expect(nichesOfIndustry(industry.id).length).toBeGreaterThan(0);
  });
});
