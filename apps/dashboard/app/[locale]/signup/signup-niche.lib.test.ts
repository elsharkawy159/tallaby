import { describe, expect, it } from "vitest";
import { signupIndustry } from "./signup-industry.lib";
import { signupNiche } from "./signup-niche.lib";

/** The niche signup saves for a pick, as the server action computes it. */
const nicheFor = (input: { industry: string; industryOther?: string; niche?: unknown }) => {
  const choice = signupIndustry(input);
  return choice.ok ? signupNiche({ industryId: choice.industryId, niche: input.niche }) : null;
};

describe("signupNiche", () => {
  it("keeps a niche of the chosen industry", () => {
    expect(signupNiche({ industryId: "fashion", niche: "tshirts" })).toBe("tshirts");
  });

  it("drops a niche of another industry, an unknown id and no choice", () => {
    expect(signupNiche({ industryId: "electronics", niche: "tshirts" })).toBeNull();
    expect(signupNiche({ industryId: "fashion", niche: "no-such-niche" })).toBeNull();
    expect(signupNiche({ industryId: "fashion", niche: null })).toBeNull();
    expect(signupNiche({ industryId: "fashion" })).toBeNull();
    expect(signupNiche({ industryId: "fashion", niche: { id: "tshirts" } })).toBeNull();
  });

  it("never saves a niche without an industry", () => {
    expect(signupNiche({ industryId: null, niche: "tshirts" })).toBeNull();
  });

  it("checks the niche against the pick's industry for all three kinds of pick", () => {
    // A STORE_INDUSTRIES industry.
    expect(nicheFor({ industry: "fashion", niche: "tshirts" })).toBe("tshirts");
    // A catalogue entry: its parent industry.
    expect(nicheFor({ industry: "abayas", niche: "tshirts" })).toBe("tshirts");
    expect(nicheFor({ industry: "perfumes", niche: "perfumes" })).toBe("perfumes");
    expect(nicheFor({ industry: "abayas", niche: "perfumes" })).toBeNull();
    // A catalogue entry with no industry, and free text.
    expect(nicheFor({ industry: "building-materials", niche: "tshirts" })).toBeNull();
    expect(nicheFor({ industry: "other", industryOther: "Garden tools", niche: "tshirts" })).toBeNull();
  });
});
